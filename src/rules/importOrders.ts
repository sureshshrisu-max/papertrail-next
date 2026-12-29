import { z } from 'zod';
import { isDay } from './dates';
import { SERVICE_CODES, type Order } from './orders';
import { STAGES, STEPS } from './stages';

export const cleanEmail = (text: string) => text.trim().toLowerCase();
export const cleanReference = (text: string) => text.trim().toUpperCase();

const required = z.string().trim().min(1);
const day = z.string().trim().refine(isDay, 'is not a real date (YYYY-MM-DD)');

const row = z
  .object({
    reference: required.transform(cleanReference),
    customerName: required,
    email: required.transform(cleanEmail),
    service: z.enum(SERVICE_CODES),
    receivedOn: day,
    stage: z.enum(STAGES),
    stageSince: day,
    neededBy: day.nullable(),
    heldFrom: z.enum(STEPS).exclude(['DELIVERED']).nullable(),
    holdReason: z
      .string()
      .nullable()
      .transform((text) => text?.trim() || null),
  })
  .refine((order) => (order.stage === 'ON_HOLD') === (order.heldFrom !== null), {
    path: ['heldFrom'],
    message: 'must be set when an order is on hold, and only then',
  });

/**
 * Turns spreadsheet rows into orders. Stray spaces and capitals are cleaned up. A value that would
 * make a due date or stage wrong stops the import with a message naming the order. A missing hold
 * reason does not: the order is real, and the pages point out what is missing.
 */
export function importOrders(rows: unknown[]): Order[] {
  return rows.map((raw, index) => {
    const result = row.safeParse(raw);
    if (result.success) return result.data;

    const name = (raw as { reference?: string } | null)?.reference ?? `row ${index + 1}`;
    const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Cannot import ${name}. ${problems.join('; ')}`);
  });
}
