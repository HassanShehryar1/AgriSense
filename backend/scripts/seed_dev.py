"""DEV ONLY: creates a test farm + admin and prints a token.
Delete this when AG-6 (login) is ready.

Run from backend/:  python -m scripts.seed_dev
"""
import secrets
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv

load_dotenv()

from sqlalchemy import select  # noqa: E402

from app import db  # noqa: E402
from app.auth import hash_token  # noqa: E402
from app.models import Farm, User, UserRole, UserSession  # noqa: E402
from app.security import hash_password  # noqa: E402

ADMIN_PHONE = "03000000000"


def main() -> None:
    db._init()
    with db.SessionLocal() as session:
        farm = session.scalar(select(Farm).where(Farm.name == "Test Farm"))
        if farm is None:
            farm = Farm(name="Test Farm", district="Lahore")
            session.add(farm)
            session.flush()

        admin = session.scalar(select(User).where(User.phone == ADMIN_PHONE))
        if admin is None:
            admin = User(
                full_name="Dev Admin",
                phone=ADMIN_PHONE,
                password_hash=hash_password("admin12345"),
                role=UserRole.admin,
                preferred_language="en",
            )
            session.add(admin)
            session.flush()

        token = secrets.token_urlsafe(32)
        session.add(
            UserSession(
                user_id=admin.id,
                token_hash=hash_token(token),
                device_info="seed_dev",
                expires_at=datetime.now(timezone.utc) + timedelta(days=7),
            )
        )
        session.commit()

        print("Farm ID:", farm.id)
        print("Token:  ", token)


if __name__ == "__main__":
    main()
