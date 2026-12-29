import { z } from 'zod';
import { STAGES } from '../rules/stages';
import { STATUS_FILTERS } from './orders';

const words = (message: string, max: number) =>
  z.string(message).trim().min(1, message).max(max, `Keep it under ${max} characters.`);

/** What the API accepts for a change. The rules themselves are in rules/stages.ts. */
export const changeRequest = z.intersection(
  z.object({
    actor: words('Enter your name, so the history shows who made the change.', 100),
    from: z.enum(STAGES, 'Say which stage the order was in: "from" is missing or unknown.'),
  }),
  z.discriminatedUnion(
    'type',
    [
      z.object({ type: z.literal('ADVANCE') }),
      z.object({ type: z.literal('HOLD'), reason: words('Give a reason for the hold.', 500) }),
      z.object({ type: z.literal('RELEASE') }),
      z.object({
        type: z.literal('FOLLOW_UP'),
        note: words('Say who you chased or what you found out.', 500),
      }),
    ],
    'The change type must be ADVANCE, HOLD, RELEASE or FOLLOW_UP.',
  ),
);

export const orderFilter = z.object({
  stage: z.enum(STAGES, 'Unknown stage.').optional(),
  status: z.enum(STATUS_FILTERS, 'Unknown status.').optional(),
});

export const customerLookup = z.object({
  reference: words('Enter your order reference.', 50),
  email: words('Enter your email address.', 254),
});
