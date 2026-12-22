import type { AreaUnit } from '../types/farm';

export type RootStackParamList = {
  Language: undefined;
  Login: undefined;
  Home: undefined;
  FarmProfile: undefined;
  Fields: undefined;
  FieldForm: { fieldId?: string };
  FieldSeason: { fieldId: string };
  SeasonForm: { fieldId: string; fieldLabel: string };
  AddOperation: { seasonId: string; context: string; seasonVariety: string | null };
  Harvest: { seasonId: string; context: string; fieldArea: number; areaUnit: AreaUnit };
  Sprint2Records: { tab?: 'dairy' | 'inventory' };
};