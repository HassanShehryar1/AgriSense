// A crop season on a field (AG-18 API). Dates are 'YYYY-MM-DD'.
export type SeasonType = 'rabi' | 'kharif';

export type Season = {
  id: string;
  fieldId: string;
  seasonType: SeasonType;
  crop: string;
  variety: string | null;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

export type ActiveSeason = Pick<Season, 'id' | 'seasonType' | 'crop' | 'startDate' | 'endDate'>;

export type SeasonInput = {
  seasonType: SeasonType;
  crop: string;
  variety: string;
  startDate: string;
  endDate: string;
};

// Stored in English; shown translated (see CROP_KEYS). Any other crop can be typed in.
export const COMMON_CROPS = [
  'Wheat',
  'Rice',
  'Cotton',
  'Sugarcane',
  'Maize',
  'Berseem',
  'Potato',
  'Mustard',
] as const;

export const CROP_MAX = 60;
