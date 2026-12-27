// Checks for the forgot-password screen (AG-37). The server checks the same rules again.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Emails stay as typed; phone numbers lose spaces and dashes (03XX XXXXXXX -> 03XXXXXXXXX) */
export function normalizeIdentity(text: string): string {
  return text.includes('@') ? text.trim() : text.replace(/[\s-]/g, '');
}

/** Removes spaces and turns Urdu digits (۱۲۳ or ١٢٣) into 123 */
export function normalizeCode(text: string): string {
  return text
    .replace(/\s/g, '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

type ResetErrors = {
  code?: 'enterResetCode';
  password?: 'passwordTooShort' | 'passwordTooLong';
  repeat?: 'passwordsDoNotMatch';
};

export function checkReset(code: string, password: string, repeat: string): ResetErrors {
  const errors: ResetErrors = {};
  if (!/^\d{6}$/.test(normalizeCode(code))) errors.code = 'enterResetCode';
  if (password.length < PASSWORD_MIN) errors.password = 'passwordTooShort';
  else if (password.length > PASSWORD_MAX) errors.password = 'passwordTooLong';
  else if (password !== repeat) errors.repeat = 'passwordsDoNotMatch';
  return errors;
}
