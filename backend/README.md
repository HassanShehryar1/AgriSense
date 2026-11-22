# AgriSense backend

Database schema for Sprint 1 (AG-5 / S1-5): `farms`, `users`, `user_sessions`.

## First-time setup

```bash
# 1. Start PostgreSQL in Docker (once)
docker run -d --name agrisense-db -e POSTGRES_PASSWORD=dev123 -e POSTGRES_DB=agrisense -p 5432:5432 postgres:16
# after a restart: docker start agrisense-db

# 2. Python environment (run inside backend/)
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env

# 3. Create the tables
alembic upgrade head
```

## Rules

- Never edit the database by hand. Change `app/models.py`, then run
  `alembic revision --autogenerate -m "what changed"`, review the new file, and run `alembic upgrade head`.
- Only one person makes a migration at a time.
- Every new table that holds farm data must have `farm_id` (NOT NULL, FK to `farms.id`).
- Never commit `.env`.
