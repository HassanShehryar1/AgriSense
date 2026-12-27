import type { Language } from './strings';

// The language the user picked on this phone always wins.
// The language on the account is only used until they pick one.
export function pickLanguage(chosen: Language | null, account: Language | null): Language {
  return chosen ?? account ?? 'en';
}
