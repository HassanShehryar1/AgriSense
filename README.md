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

## Demo data (development only)

```bash
docker compose exec api python -m scripts.seed_dev
```

This creates two farms (Green Valley Farm and Sunrise Dairy Farm) and an admin, owner, supervisor and worker. Every demo password is `demo1234`. The script prints all logins. Never run it on a real database; it refuses to run when `APP_ENV=production`.

To show session expiry in a demo, set `SESSION_MINUTES=1` in `backend/.env` and restart the API. Use `60` for normal use.

## Start the web admin

```bash
cd web-admin
npm install
npm run dev
```

Open `http://localhost:5173` and log in with an admin or owner email (for example `admin@agrisense.pk` / `demo1234`). Supervisors and workers use the mobile app.

## Start the mobile app

See [`mobile/README.md`](mobile/README.md).
