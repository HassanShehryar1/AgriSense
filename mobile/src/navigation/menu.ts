import type { StringKey } from '../i18n/strings';
import type { UserRole } from '../types/auth';

export type MenuItem = {
  key: string;
  titleKey: StringKey;
  roles: UserRole[];
  route?: 'FarmProfile' | 'Fields' | 'Sprint2Records'; // only screens that exist have a route
};

// Who sees what on mobile (AG-11). Confirm this table with the team.
export const MENU_ITEMS: MenuItem[] = [
  { key: 'farm', titleKey: 'menuFarmProfile', roles: ['owner'], route: 'FarmProfile' },
  { key: 'fields', titleKey: 'menuFields', roles: ['owner', 'supervisor', 'worker'], route: 'Fields' },
  { key: 'tasks', titleKey: 'menuTasks', roles: ['owner', 'supervisor', 'worker'] },
  { key: 'dairy', titleKey: 'menuDairy', roles: ['owner', 'supervisor', 'worker'], route: 'Sprint2Records' },
  { key: 'inventory', titleKey: 'menuInventory', roles: ['owner', 'supervisor'], route: 'Sprint2Records' },
  { key: 'reports', titleKey: 'menuReports', roles: ['owner', 'supervisor'] },
  { key: 'finance', titleKey: 'menuFinance', roles: ['owner'] },
];

export const ROLE_LABEL_KEYS: Record<UserRole, StringKey> = {
  admin: 'roleAdmin',
  owner: 'roleOwner',
  supervisor: 'roleSupervisor',
  worker: 'roleWorker',
};

export function menuForRole(role: UserRole): MenuItem[] {
  return MENU_ITEMS.filter((item) => item.roles.includes(role));
}