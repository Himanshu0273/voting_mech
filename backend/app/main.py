from datetime import timedelta
from typing import Literal
import jwt
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, Field
from pwdlib import PasswordHash
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .db import get_db, settings
from .models import Member, Round, Candidate, Ballot, now

app = FastAPI(title="Toastmasters Awards")
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_origin], allow_methods=["GET","POST","PATCH"], allow_headers=["Authorization","Content-Type"])
passwords = PasswordHash.recommended()
bearer = OAuth2PasswordBearer(tokenUrl="/auth/login")
Category = Literal["speaker", "evaluator"]

def fail(code, detail):
    raise HTTPException(code, detail)

def current(token: str = Depends(bearer), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        member = db.get(Member, int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        fail(401, "Invalid session")
    if not member or not member.active:
        fail(401, "Inactive account")
    return member

def admin(member: Member = Depends(current)):
    if not member.admin:
        fail(403, "Admin required")
    return member

def member_view(m):
    return dict(id=m.id, name=m.name, email=m.email, admin=m.admin, active=m.active)

@app.post("/auth/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    m = db.scalar(select(Member).where(Member.email == form.username.strip().lower()))
    if not m or not m.active or not passwords.verify(form.password, m.password_hash):
        fail(401, "Invalid credentials")
    token = jwt.encode({"sub": str(m.id), "exp": now() + timedelta(minutes=settings.token_minutes)}, settings.jwt_secret, algorithm="HS256")
    return {"access_token": token, "token_type": "bearer", "member": member_view(m)}

@app.get("/auth/me")
def me(m: Member = Depends(current)):
    return member_view(m)

class MemberCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=10, max_length=128)
    admin: bool = False

class MemberUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    active: bool | None = None

@app.get("/members")
def members(_: Member = Depends(admin), db: Session = Depends(get_db)):
    return [member_view(m) for m in db.scalars(select(Member).order_by(Member.name))]

@app.post("/members", status_code=201)
def add_member(data: MemberCreate, _: Member = Depends(admin), db: Session = Depends(get_db)):
    m = Member(name=data.name.strip(), email=data.email.strip().lower(), password_hash=passwords.hash(data.password), admin=data.admin)
    db.add(m)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        fail(409, "Email already exists")
    return member_view(m)

@app.patch("/members/{id}")
def update_member(id: int, data: MemberUpdate, actor: Member = Depends(admin), db: Session = Depends(get_db)):
    m = db.get(Member, id)
    if not m: fail(404, "Member not found")
    if m.id == actor.id and data.active is False: fail(400, "Cannot deactivate yourself")
    for key, value in data.model_dump(exclude_none=True).items():
        setattr(m, key, value)
    db.commit()
    return member_view(m)

class CandidateInput(BaseModel):
    member_id: int
    category: Category

class RoundInput(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    kind: Literal["weekly", "championship"] = "weekly"
    candidates: list[CandidateInput]

def set_candidates(db, r, candidates):
    seen = set()
    for c in candidates:
        key = (c.member_id, c.category)
        m = db.get(Member, c.member_id)
        if key in seen or not m or not m.active:
            fail(400, "Duplicate or inactive candidate")
        seen.add(key)
    if not all(any(c.category == cat for c in candidates) for cat in ("speaker", "evaluator")):
        fail(400, "Each category needs a candidate")
    for c in candidates:
        db.add(Candidate(round_id=r.id, member_id=c.member_id, category=c.category))

def round_view(db, r):
    rows = db.execute(select(Candidate, Member.name).join(Member, Candidate.member_id == Member.id).where(Candidate.round_id == r.id).order_by(Candidate.id)).all()
    return dict(id=r.id, title=r.title, kind=r.kind, status=r.status, created_at=r.created_at, closed_at=r.closed_at,
                candidates=[dict(id=c.id, member_id=c.member_id, name=name, category=c.category) for c,name in rows])

@app.post("/rounds", status_code=201)
def create_round(data: RoundInput, _: Member = Depends(admin), db: Session = Depends(get_db)):
    r = Round(title=data.title, kind=data.kind)
    db.add(r)
    db.flush()
    set_candidates(db, r, data.candidates)
    db.commit()
    return round_view(db, r)

@app.get("/rounds")
def rounds(_: Member = Depends(current), db: Session = Depends(get_db)):
    return [round_view(db,r) for r in db.scalars(select(Round).order_by(Round.id.desc())) if r.status != "draft" or _.admin]

def locked_round(db, id):
    r = db.scalar(select(Round).where(Round.id == id).with_for_update())
    if not r: fail(404, "Round not found")
    return r

@app.patch("/rounds/{id}")
def edit_round(id: int, data: RoundInput, _: Member = Depends(admin), db: Session = Depends(get_db)):
    r = locked_round(db,id)
    if r.status != "draft": fail(409, "Only drafts can be edited")
    for c in db.scalars(select(Candidate).where(Candidate.round_id == id)):
        db.delete(c)
    db.flush()
    r.title, r.kind = data.title, data.kind
    set_candidates(db,r,data.candidates)
    db.commit()
    return round_view(db,r)

def transition(id: int, action: Literal["open","close"], db: Session):
    r = locked_round(db,id)
    if action == "open" and r.status == "draft":
        r.status = "open"
    elif action == "close" and r.status == "open":
        r.status, r.closed_at = "closed", now()
    else: fail(409, "Invalid state transition")
    db.commit()
    return round_view(db,r)

@app.post("/rounds/{id}/open")
def open_round(id: int, _: Member = Depends(admin), db: Session = Depends(get_db)):
    return transition(id, "open", db)

@app.post("/rounds/{id}/close")
def close_round(id: int, _: Member = Depends(admin), db: Session = Depends(get_db)):
    return transition(id, "close", db)

class Vote(BaseModel):
    speaker_id: int
    evaluator_id: int

@app.post("/rounds/{id}/ballot", status_code=201)
def vote(id: int, data: Vote, m: Member = Depends(current), db: Session = Depends(get_db)):
    r = locked_round(db,id)
    if r.status != "open": fail(409, "Voting is closed")
    for cid, category in [(data.speaker_id,"speaker"),(data.evaluator_id,"evaluator")]:
        c = db.get(Candidate,cid)
        if not c or c.round_id != id or c.category != category:
            fail(400, "Invalid candidate")
    db.add(Ballot(round_id=id, voter_id=m.id, **data.model_dump()))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        fail(409, "You have already voted")
    return {"submitted": True}

@app.get("/rounds/{id}/my-ballot")
def my_ballot(id: int, m: Member = Depends(current), db: Session = Depends(get_db)):
    b = db.scalar(select(Ballot).where(Ballot.round_id == id, Ballot.voter_id == m.id))
    return {"submitted": b is not None}

@app.get("/rounds/{id}/results")
def results(id: int, _: Member = Depends(current), db: Session = Depends(get_db)):
    r = db.get(Round,id)
    if not r: fail(404,"Round not found")
    if r.status != "closed": fail(409,"Results are available after closure")
    ballots = list(db.scalars(select(Ballot).where(Ballot.round_id == id)))
    candidates = round_view(db,r)["candidates"]
    result = {}
    for category in ("speaker","evaluator"):
        counts = [dict(c, votes=sum(getattr(b,category+"_id") == c["id"] for b in ballots)) for c in candidates if c["category"] == category]
        top = max((c["votes"] for c in counts), default=0)
        result[category] = {"counts": counts, "winners": [c for c in counts if top > 0 and c["votes"] == top]}
    return result

@app.get("/rounds/{id}/audit")
def audit(id: int, _: Member = Depends(admin), db: Session = Depends(get_db)):
    r = db.get(Round,id)
    if not r: fail(404,"Round not found")
    if r.status != "closed": fail(409,"Individual ballots are available after closure")
    return [dict(voter_id=b.voter_id, speaker_id=b.speaker_id, evaluator_id=b.evaluator_id) for b in db.scalars(select(Ballot).where(Ballot.round_id == id))]

@app.get("/showcase")
def showcase(db: Session = Depends(get_db)):
    closed = list(db.scalars(select(Round).where(Round.status == "closed").order_by(Round.closed_at.desc())))
    return [{"round":round_view(db,r), "results":results(r.id, None, db)} for r in closed]

@app.get("/championship/qualifiers")
def qualifiers(_: Member = Depends(admin), db: Session = Depends(get_db)):
    """Suggest winners from the five most recently closed weekly rounds."""
    recent = list(db.scalars(select(Round).where(Round.kind == "weekly", Round.status == "closed").order_by(Round.closed_at.desc(), Round.id.desc()).limit(5)))
    eligible = {"speaker":set(), "evaluator":set()}
    for r in recent:
        outcome = results(r.id, None, db)
        for category in eligible:
            eligible[category].update(w["member_id"] for w in outcome[category]["winners"])
    active = set(db.scalars(select(Member.id).where(Member.active == True)))
    return {"rounds":len(recent), "candidates":{k:sorted(v & active) for k,v in eligible.items()}}
