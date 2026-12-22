"""Provision the first administrator interactively."""
from getpass import getpass
from sqlalchemy import select
from .db import SessionLocal
from .models import Member
from .main import passwords

def main():
    email = input("Admin email: ").strip().lower()
    name = input("Admin name: ").strip()
    password = getpass("Password (at least 10 characters): ")
    if not email or not name or len(password) < 10 or password != getpass("Confirm password: "):
        raise SystemExit("Invalid input or passwords do not match")
    with SessionLocal() as db:
        if db.scalar(select(Member.id).where(Member.admin == True).limit(1)):
            raise SystemExit("An administrator already exists")
        if db.scalar(select(Member.id).where(Member.email == email)):
            raise SystemExit("Email already exists")
        db.add(Member(name=name,email=email,password_hash=passwords.hash(password),admin=True))
        db.commit()
    print("Administrator created.")

if __name__ == "__main__":
    main()
