// Set these in mobile/.env.local (it is not committed). Restart Expo after changing them.
export const USE_FAKE_API = (process.env.EXPO_PUBLIC_USE_FAKE_API ?? 'true') !== 'false';
export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000'
).replace(/\/+$/, '');
export const REQUEST_TIMEOUT_MS = 15000;