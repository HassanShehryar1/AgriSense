# AgriSense mobile app

React Native (Expo) app for farm owners, supervisors and workers. English and Urdu.

## Run it

    cd mobile
    npm install
    npx expo start

Scan the QR code with Expo Go (phone and computer on the same Wi-Fi).

## Fake mode (default)

The app starts with a fake login and fake farm data, so it works without a backend.

| Role       | Phone       | Password |
|------------|-------------|----------|
| Owner      | 03000000001 | demo1234 |
| Supervisor | 03000000002 | demo1234 |
| Worker     | 03000000003 | demo1234 |

## Using the real backend

1. Copy `.env.example` to `.env.local`.
2. Set `EXPO_PUBLIC_USE_FAKE_API=false` and `EXPO_PUBLIC_API_URL=http://<computer-ip>:8000`.
3. Start the backend so the phone can reach it:
   `uvicorn app.main:app --host 0.0.0.0 --reload`
4. Restart Expo with `npx expo start -c`.

Endpoints used: `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `GET /farms/me`, `PUT /farms/me`.
The login password must be at least 8 characters (backend rule). Sessions last 60 minutes.

## Where things are

- `src/screens` - Language, Login, Home, Farm profile
- `src/components` - buttons, inputs, language card, animated farm scene
- `src/session` - login session (secure storage, auto-expiry, logout)
- `src/services` - API calls (`authService`, `farmService`) and the fake versions
- `src/navigation/menu.ts` - which role sees which menu item (AG-11)
- `src/storage` - SQLite database on the phone (AG-38): saved lists, records waiting to be sent, and the sync queue (AG-39)
- `src/i18n` - English and Urdu texts

## Known limits

- The real API connection has not been tested against a live server yet.
- No refresh token: after 60 minutes the user must log in again.
- Farm profile and menu texts are English only for now.
- Offline (AG-38, AG-39): lists that were opened before can be read, and crop operations, harvests, feeding, health events and stock movements can be added. They are sent by themselves later. Adding or editing fields, seasons, animals, sheds, groups and stock items still needs internet.
- The role-to-menu table in `menu.ts` is a proposal and needs team confirmation.