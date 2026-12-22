"""Explicit development seed. Never run automatically in production."""
import os
from sqlalchemy import select
from .db import SessionLocal
from .models import Member, Round, Candidate, Ballot, now
from datetime import timedelta
from .main import passwords

def seed():
    password = os.environ.get("SEED_PASSWORD")
    if not password or len(password) < 10:
        raise SystemExit("Set SEED_PASSWORD to at least 10 characters")
    with SessionLocal() as db:
        if db.scalar(select(Member.id).limit(1)):
            raise SystemExit("Database already contains members; seed skipped")
        people = [("Alex Morgan","admin"),("Maya Chen","maya"),("Daniel Brooks","daniel"),("Priya Shah","priya"),("Noah Williams","noah"),("Aisha Patel","aisha")]
        members = []
        for name, handle in people:
            m = Member(name=name,email=handle+"@toast.local",password_hash=passwords.hash(password),admin=handle=="admin")
            db.add(m)
            members.append(m)
        db.flush()
        r = Round(title="Weekly Awards",status="open",kind="weekly")
        db.add(r)
        db.flush()
        for category, group in [("speaker",members[1:4]),("evaluator",members[3:6])]:
            for m in group:
                db.add(Candidate(round_id=r.id,member_id=m.id,category=category))
        previous = Round(title="Previous Weekly Awards",status="closed",kind="weekly",closed_at=now()-timedelta(days=7))
        db.add(previous)
        db.flush()
        speaker = Candidate(round_id=previous.id,member_id=members[1].id,category="speaker")
        evaluator = Candidate(round_id=previous.id,member_id=members[3].id,category="evaluator")
        db.add_all([speaker,evaluator])
        db.flush()
        for voter in members[:3]:
            db.add(Ballot(round_id=previous.id,voter_id=voter.id,speaker_id=speaker.id,evaluator_id=evaluator.id))
        db.commit()

if __name__ == "__main__":
    seed()
