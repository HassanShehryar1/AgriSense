import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Base(DeclarativeBase):
    """Base class for all AgriSense database models."""
    pass


engine = None
SessionLocal = None


def _init() -> None:
    global engine, SessionLocal
    if engine is None:
        engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)
        SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_session():
    _init()
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
