import type { StringKey } from '../i18n/strings';
import type { AreaUnit, MilkUnit, WeightUnit } from '../types/farm';

// Which text to show for each unit, in the user's language
export const AREA_LABEL_KEYS: Record<AreaUnit, StringKey> = {
  acre: 'optAcre',
  kanal: 'optKanal',
  hectare: 'optHectare',
};

export const MILK_LABEL_KEYS: Record<MilkUnit, StringKey> = {
  litre: 'optLitre',
  kg: 'optKg',
};

export const WEIGHT_LABEL_KEYS: Record<WeightUnit, StringKey> = {
  kg: 'optKg',
  maund: 'optMaund',
};