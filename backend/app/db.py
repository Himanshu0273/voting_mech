from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    environment: str = "development"
    database_url: str = "postgresql+psycopg://toast:toast@localhost:5432/toast"
    jwt_secret: str = "development-only-change-before-deployment"
    token_minutes: int = 480
    frontend_origin: str = "http://localhost:3000"

settings = Settings()
if settings.environment == "production" and (len(settings.jwt_secret) < 32 or settings.jwt_secret.startswith(("development-", "replace-"))):
    raise RuntimeError("Set a strong JWT_SECRET for production")
engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

def get_db():
    with SessionLocal() as db:
        yield db
