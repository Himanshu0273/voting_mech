import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.db import Base, get_db
from app.main import app, passwords
from app.models import Member

@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread":False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    with factory() as db:
        for name, is_admin in [("admin",True),("one",False),("two",False)]:
            db.add(Member(name=name,email=name+"@test.local",password_hash=passwords.hash("test-password-123"),admin=is_admin))
        db.commit()
    def override():
        with factory() as db:
            yield db
    app.dependency_overrides[get_db] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    engine.dispose()

def auth(client, name):
    response = client.post("/auth/login", data={"username":name+"@test.local","password":"test-password-123"})
    assert response.status_code == 200
    return {"Authorization":"Bearer "+response.json()["access_token"]}

def make_round(client, headers):
    response = client.post("/rounds",headers=headers,json={"title":"Week 1","candidates":[{"member_id":2,"category":"speaker"},{"member_id":3,"category":"evaluator"}]})
    assert response.status_code == 201
    return response.json()

def test_privacy_and_ballot_lifecycle(client):
    admin, member = auth(client,"admin"), auth(client,"one")
    r = make_round(client,admin)
    rid = r["id"]
    speaker, evaluator = [c["id"] for c in r["candidates"]]
    ballot = {"speaker_id":speaker,"evaluator_id":evaluator}
    assert client.get("/rounds",headers=member).json() == []
    assert client.post(f"/rounds/{rid}/ballot",headers=member,json=ballot).status_code == 409
    assert client.post(f"/rounds/{rid}/open",headers=member).status_code == 403
    assert client.post(f"/rounds/{rid}/open",headers=admin).status_code == 200
    assert client.get(f"/rounds/{rid}/results",headers=member).status_code == 409
    assert client.get(f"/rounds/{rid}/audit",headers=admin).status_code == 409
    assert client.post(f"/rounds/{rid}/ballot",headers=member,json={"speaker_id":evaluator,"evaluator_id":speaker}).status_code == 400
    assert client.post(f"/rounds/{rid}/ballot",headers=member,json=ballot).status_code == 201
    assert client.post(f"/rounds/{rid}/ballot",headers=member,json=ballot).status_code == 409
    assert client.get(f"/rounds/{rid}/my-ballot",headers=member).json() == {"submitted":True}
    assert client.post(f"/rounds/{rid}/close",headers=admin).status_code == 200
    assert client.get(f"/rounds/{rid}/audit",headers=member).status_code == 403
    assert client.get(f"/rounds/{rid}/audit",headers=admin).json()[0]["voter_id"] == 2
    assert client.get(f"/rounds/{rid}/results",headers=member).json()["speaker"]["winners"][0]["votes"] == 1
    assert len(client.get("/showcase").json()) == 1
    assert client.post(f"/rounds/{rid}/ballot",headers=auth(client,"two"),json=ballot).status_code == 409

def test_ties_and_no_votes(client):
    a = auth(client,"admin")
    r = make_round(client,a)
    rid = r["id"]
    client.post(f"/rounds/{rid}/open",headers=a)
    client.post(f"/rounds/{rid}/close",headers=a)
    result = client.get(f"/rounds/{rid}/results",headers=a).json()
    assert result["speaker"]["winners"] == []

def test_admin_roster_and_validation(client):
    a, m = auth(client,"admin"), auth(client,"one")
    assert client.get("/members",headers=m).status_code == 403
    assert client.patch("/members/1",headers=a,json={"active":False}).status_code == 400
    assert client.patch("/members/2",headers=a,json={"active":False}).status_code == 200
    assert client.get("/auth/me",headers=m).status_code == 401
    assert client.post("/rounds",headers=a,json={"title":"Invalid","candidates":[]}).status_code == 400
