# AgriSense Sprint 1 Implementation

## Sameer's assigned tasks

| Backlog ID | Task | Implementation |
|---|---|---|
| S1-1 | Repository, branching, and CI foundation | `.github/workflows/ci.yml`, backend test commands, repository structure |
| S1-2 | FastAPI and PostgreSQL development environment | `docker-compose.yml`, `backend/Dockerfile`, Alembic setup |
| S1-6 | Password hashing and token sessions | `backend/app/security.py`, `backend/app/api/auth.py`, `backend/app/auth.py` |
| S1-10 | Server-side role-based access control | `backend/app/permissions.py`, user-management endpoint, permission tests |
| S1-13 | Farm/tenant data separation | `farm_id` constraints in `backend/app/models.py`, owner farm checks, migration |

## API contract

- `POST /auth/login`: accepts registered email or phone plus password and returns a bearer token, expiry, and user context.
- `GET /auth/me`: returns the current authenticated user, role, and farm ID.
- `POST /auth/logout`: revokes the current token session.
- `POST /users`: creates a user only when the authenticated actor has permission and the target farm is valid.
- `GET /health`: unauthenticated service health check.

Clients send:

```text
Authorization: Bearer <access_token>
```

The canonical roles are `admin`, `owner`, `supervisor`, and `worker`. The mobile and web clients must treat HTTP 401 as login/session failure and HTTP 403 as insufficient permission. Client-side route hiding is not a security control; the backend remains authoritative.

## Data-isolation rule

Every farm-owned table must include a non-null `farm_id` foreign key to `farms.id`. The existing Sprint 1 schema stores farm membership on `users.farm_id`; the user-management service prevents owners from creating users in another farm. Future crop, dairy, inventory, finance, and task tables must follow the same rule and filter every query by the authenticated farm context.

## Evidence

Local verification performed on the integrated repository:

```text
pytest -q
4 passed
python -m compileall -q app tests
```

Docker Compose syntax and runtime must be verified on a machine with Docker installed:

```bash
docker compose up --build
curl http://localhost:8000/health
```

## Team integration

Hassan can build the web user-management screen against `/users` and the auth endpoints. Ali can implement mobile login using secure token storage and `/auth/me`; role names and HTTP status behavior must remain unchanged.
