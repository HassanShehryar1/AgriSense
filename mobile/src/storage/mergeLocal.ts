import type { LocalRecord } from './localStore';

// AG-39: puts records that are still on the phone into the lists of the server.

/** Adds the waiting records that the server does not have yet */
export function addWaiting<Row extends { id: string }>(
  rows: Row[],
  local: LocalRecord[],
  toRow: (record: LocalRecord) => Row
): Row[] {
  const known = new Set(rows.map((r) => r.id));
  return [...rows, ...local.filter((r) => r.status === 'pending' && !known.has(r.id)).map(toRow)];
}

type Movement = { item_id: string; movement_type: 'receive' | 'issue' | 'waste' | 'adjustment'; quantity: number };

/** Stock after the waiting movements of this item, the same way the server will calculate it */
export function stockAfter(quantity: string, itemId: string, local: LocalRecord[]): string {
  let total = Number(quantity);
  for (const record of local) {
    const m = record.payload as Movement;
    if (record.status !== 'pending' || m.item_id !== itemId) continue;
    if (m.movement_type === 'adjustment') total = m.quantity;
    else total += m.movement_type === 'receive' ? m.quantity : -m.quantity;
  }
  return String(Number(total.toFixed(3)));
}
