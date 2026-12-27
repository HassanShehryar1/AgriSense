import type { Animal, AnimalGroup, Shed, StockItem } from '../services/sprint2Service';
import type { AreaUnit } from '../types/farm';

export type RootStackParamList = {
  Language: undefined;
  Login: { passwordChanged?: boolean } | undefined;
  ForgotPassword: { identity?: string } | undefined;
  Home: undefined;
  Sync: undefined;
  FarmProfile: undefined;
  Fields: undefined;
  FieldForm: { fieldId?: string };
  FieldSeason: { fieldId: string };
  SeasonForm: { fieldId: string; fieldLabel: string };
  AddOperation: { seasonId: string; context: string; seasonVariety: string | null };
  Harvest: { seasonId: string; context: string; fieldArea: number; areaUnit: AreaUnit };
  Sprint2Records: { tab?: 'dairy' | 'inventory' };
  StockHistory: { item: StockItem };
  RecordForm:
    | { kind: 'shed'; record?: Shed }
    | { kind: 'group'; record?: AnimalGroup }
    | { kind: 'animal'; record?: Animal }
    | { kind: 'stock'; record?: StockItem }
    | { kind: 'movement'; record: StockItem }
    | { kind: 'health'; record: Animal };
};