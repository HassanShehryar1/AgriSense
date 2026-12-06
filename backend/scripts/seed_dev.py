"""DEV / DEMO ONLY: creates two demo farms and demo users.

Never run this on a real (production) database. It refuses to run when
APP_ENV=production. Real farms and users are created by an admin in the
web admin dashboard.

Run from backend/:          python -m scripts.seed_dev
Run inside Docker Compose:  docker compose exec api python -m scripts.seed_dev

Running it again is safe: existing demo farms and users are reused, and the
demo passwords and roles are reset to the values below.
"""
import os
import sys

from dotenv import load_dotenv

load_dotenv()

from sqlalchemy import select  # noqa: E402

from app import db  # noqa: E402
from app.models import Farm, User, UserRole  # noqa: E402
from app.security import hash_password  # noqa: E402

DEMO_PASSWORD = "demo1234"

FARMS = [
    {"key": "A", "name": "Green Valley Farm", "district": "Lahore", "tehsil": "Raiwind"},
    {"key": "B", "name": "Sunrise Dairy Farm", "district": "Okara", "tehsil": "Renala Khurd"},
]

# (full name, email, phone, role, farm key or None for admin)
USERS = [
    ("Demo Admin", "admin@agrisense.pk", "03000000000", UserRole.admin, None),
    ("Owner A", "owner.a@agrisense.pk", "03000000001", UserRole.owner, "A"),
    ("Supervisor A", "supervisor.a@agrisense.pk", "03000000002", UserRole.supervisor, "A"),
    ("Worker A", "worker.a@agrisense.pk", "03000000003", UserRole.worker, "A"),
    ("Owner B", "owner.b@agrisense.pk", "03000000011", UserRole.owner, "B"),
    ("Supervisor B", "supervisor.b@agrisense.pk", "03000000012", UserRole.supervisor, "B"),
    ("Worker B", "worker.b@agrisense.pk", "03000000013", UserRole.worker, "B"),
]


def main() -> None:
    if os.environ.get("APP_ENV", "").lower() == "production":
        sys.exit("seed_dev refused: APP_ENV is production. Demo data must never go into a real database.")

    db._init()
    with db.SessionLocal() as session:
        farms: dict[str, Farm] = {}
        for spec in FARMS:
            farm = session.scalar(select(Farm).where(Farm.name == spec["name"]))
            if farm is None:
                farm = Farm(name=spec["name"], district=spec["district"], tehsil=spec["tehsil"])
                session.add(farm)
                session.flush()
            farms[spec["key"]] = farm

        password_hash = hash_password(DEMO_PASSWORD)
        for full_name, email, phone, role, farm_key in USERS:
            user = session.scalar(select(User).where(User.phone == phone))
            if user is None:
                user = User(full_name=full_name, phone=phone, password_hash=password_hash, role=role)
                session.add(user)
            user.full_name = full_name
            user.email = email
            user.password_hash = password_hash
            user.role = role
            user.farm_id = farms[farm_key].id if farm_key else None
            user.is_active = True
            user.deleted_at = None
            user.preferred_language = "en"
        session.commit()

        print("Demo data ready. Password for every account:", DEMO_PASSWORD)
        print()
        for spec in FARMS:
            print(f"Farm {spec['key']}: {spec['name']}  (id {farms[spec['key']].id})")
        print()
        print(f"{'Role':<12}{'Farm':<6}{'Email':<28}Phone")
        for _, email, phone, role, farm_key in USERS:
            print(f"{role.value:<12}{farm_key or '-':<6}{email:<28}{phone}")


if __name__ == "__main__":
    main()
