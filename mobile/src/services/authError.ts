// Error codes used by the auth services (the screens check error.message)
export class AuthError extends Error {
  constructor(
    code: 'INVALID_CREDENTIALS' | 'SESSION_INVALID' | 'NETWORK_ERROR' | 'SERVER_ERROR' | 'INVALID_CODE'
  ) {
    super(code);
  }
}