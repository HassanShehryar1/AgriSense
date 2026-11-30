# AgriSense

Offline-first, bilingual farm management system for crop and dairy operations in Pakistan.

## Current repository structure

- `backend/`: FastAPI, SQLAlchemy, Alembic, PostgreSQL schema, authentication, RBAC, and tenant foundation.
- `web-admin/`: React/Vite administration dashboard skeleton for Hassan's work.
- `docs/`: architecture, setup, and Sprint 1 implementation evidence.
- `docker-compose.yml`: local PostgreSQL and API development environment.

## Sprint 1

Sameer's assigned Sprint 1 implementation is documented in [`docs/SPRINT1_IMPLEMENTATION.md`](docs/SPRINT1_IMPLEMENTATION.md). It includes secure password hashing, bearer token sessions, login, logout, current-user context, server-side permissions, farm-scoped user creation, Docker setup, CI, and automated tests.

## Start the backend

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

Then open `http://localhost:8000/docs` or check `http://localhost:8000/health`.

The web-admin app remains the shared frontend workspace for the team. Hassan should use the authentication and user-management API contract, while Ali's mobile work should use the same token and role contract when the mobile client is added.
