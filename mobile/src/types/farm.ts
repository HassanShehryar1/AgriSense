export type AreaUnit = 'acre' | 'kanal' | 'hectare';
export type MilkUnit = 'litre' | 'kg';
export type WeightUnit = 'kg' | 'maund';

export type FarmProfile = {
  name: string;
  district: string;
  tehsil: string;
  village: string;
  areaUnit: AreaUnit;
  milkUnit: MilkUnit;
  weightUnit: WeightUnit;
};

export const DEFAULT_FARM_PROFILE: FarmProfile = {
  name: '',
  district: '',
  tehsil: '',
  village: '',
  areaUnit: 'acre',
  milkUnit: 'litre',
  weightUnit: 'kg',
};

export const AREA_OPTIONS = [
  { value: 'acre', label: 'Acre' },
  { value: 'kanal', label: 'Kanal' },
  { value: 'hectare', label: 'Hectare' },
] as const;

export const MILK_OPTIONS = [
  { value: 'litre', label: 'Litre' },
  { value: 'kg', label: 'Kg' },
] as const;

export const WEIGHT_OPTIONS = [
  { value: 'kg', label: 'Kg' },
  { value: 'maund', label: 'Maund' },
] as const;