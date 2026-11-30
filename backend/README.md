# AgriSense backend

FastAPI backend and Alembic database schema for Sprint 1. The current schema covers farms, users, and user sessions. Every future farm-owned table must include a non-null `farm_id` foreign key to `farms.id`.

## Local setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt pytest
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

The API is available at `http://localhost:8000`, OpenAPI documentation is at `/docs`, and health is at `/health`.

## Docker setup

From the repository root:

```bash
docker compose up --build
```

## Authentication API

`POST /auth/login` accepts:

```json
{"identity":"owner@example.com","password":"password123"}
```

`identity` can be the registered email or phone number. The response includes `access_token`, `token_type`, `expires_at`, and the authenticated user context.

Use the token as:

```text
Authorization: Bearer <access_token>
```

Protected endpoints include `GET /auth/me`, `POST /auth/logout`, and `POST /users`. The server checks role and farm permissions for every protected request.

## Tests

```bash
pytest -q
python -m compileall -q app tests
```

## Database rules

Never edit the database manually. Change `app/models.py`, create an Alembic migration, review it, and run `alembic upgrade head`. Only one team member should create a migration at a time. Never commit `.env` or credentials.
