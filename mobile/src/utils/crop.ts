import type { StringKey } from '../i18n/strings';

// Crops are saved in English (e.g. 'Wheat') and shown in the user's language.
export const CROP_KEYS: Record<string, StringKey> = {
  Wheat: 'cropWheat',
  Rice: 'cropRice',
  Cotton: 'cropCotton',
  Sugarcane: 'cropSugarcane',
  Maize: 'cropMaize',
  Berseem: 'cropBerseem',
  Potato: 'cropPotato',
  Mustard: 'cropMustard',
};

export function cropLabel(crop: string, t: (key: StringKey) => string): string {
  const key = CROP_KEYS[crop];
  return key ? t(key) : crop; // a typed-in crop is shown as entered
}
