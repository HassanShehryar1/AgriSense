# AgriSense

Offline-first, bilingual (English and Urdu) farm management system for crop and dairy operations in Pakistan.

**Status:** Sprint 1 and Sprint 2 complete. Sprint 3 is next.

**Live deployment (Microsoft Azure):**
- Web admin: https://agrisense-umt.indiasouthcentral.cloudapp.azure.com
- API docs: https://agrisense-umt.indiasouthcentral.cloudapp.azure.com/api/docs

## Features up to Sprint 2

- **Accounts and access:** login, logout, password reset, role-based permissions (admin, owner, supervisor, worker), user management and farm-level data separation.
- **Farm and crops:** farm profile, fields, crop seasons, field activities and season yield.
- **Dairy:** sheds, animal groups, animal profiles, feeding records and health events.
- **Inventory:** stock items and stock movements (receive, issue, waste, adjust).
- **Archive and restore** for fields, seasons, sheds, groups, animals and stock items.
- **Offline support:** the mobile app stores records on the device and syncs them with the server.

## Repository structure

- `backend/`: FastAPI, SQLAlchemy, Alembic and PostgreSQL.
- `web-admin/`: React and Vite dashboard for admins and owners (login, password reset, users).
- `mobile/`: React Native (Expo) app for farm operations.
- `agrisense-deploy/deploy/`: production Docker Compose, Caddy (HTTPS) and setup script.
- `docs/`: [Sprint 1](docs/SPRINT1_IMPLEMENTATION.md), [Sprint 2](docs/SPRINT2_IMPLEMENTATION.md) and [Sprint 2 sign-off evidence](docs/SPRINT2_SIGNOFF_EVIDENCE.md).
- `docker-compose.yml`: local PostgreSQL and API.

## Run locally

### Backend

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

Open `http://localhost:8000/docs`, or check `http://localhost:8000/api/health`.

### Demo data (development and demonstration only)

```bash
docker compose exec api python -m scripts.seed_dev
```

This creates two farms (Green Valley Farm and Sunrise Dairy Farm) with demo users. The script prints all logins. The local demo password is `demo1234`; the cloud deployment uses a different one. Never run it on a real database. It refuses to run when `APP_ENV=production`.

### Web admin

```bash
cd web-admin
npm install
npm run dev
```

Open `http://localhost:5173` and log in as an admin or owner (for example `admin@agrisense.pk`). Supervisors and workers use the mobile app.

### Mobile app

See [`mobile/README.md`](mobile/README.md). The app uses fake data by default. To use the cloud backend, create `mobile/.env.local`:

```
EXPO_PUBLIC_USE_FAKE_API=false
EXPO_PUBLIC_API_URL=https://agrisense-umt.indiasouthcentral.cloudapp.azure.com/api
```

Then run `npm install` and `npx expo start -c` inside `mobile/`.

## Cloud deployment

The web admin, API and PostgreSQL database run in Docker containers on one Azure virtual machine (Ubuntu 24.04). Caddy serves the web admin, forwards `/api` to FastAPI and manages HTTPS.

First deployment, on the server (ports 80 and 443 open, DNS name set):

```bash
git clone https://github.com/HassanShehryar1/AgriSense
cd AgriSense
cp -r agrisense-deploy/deploy .
bash deploy/setup.sh <server-dns-name>
```

Update after new code is merged:

```bash
cd AgriSense
git pull
cp -r agrisense-deploy/deploy/. deploy/
sudo docker compose -f deploy/docker-compose.prod.yml up -d --build
```
