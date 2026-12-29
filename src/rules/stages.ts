/** The five steps of an order. They happen in this order, one at a time. */
export const STEPS = ['RECEIVED', 'DOCS_CHECKED', 'SUBMITTED', 'ISSUED', 'DELIVERED'] as const;
export const STAGES = [...STEPS, 'ON_HOLD'] as const;

export type Step = (typeof STEPS)[number];
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  RECEIVED: 'Received',
  DOCS_CHECKED: 'Documents checked',
  SUBMITTED: 'Submitted',
  ISSUED: 'Issued',
  DELIVERED: 'Delivered',
  ON_HOLD: 'On hold',
};

/** The part of an order that a change can touch. */
export interface StageState {
  stage: Stage;
  /** The step an on-hold order goes back to. Null unless the order is on hold. */
  heldFrom: Step | null;
  holdReason: string | null;
}

export const CHANGE_TYPES = ['ADVANCE', 'HOLD', 'RELEASE', 'FOLLOW_UP'] as const;

export type Change =
  | { type: 'ADVANCE' }
  | { type: 'HOLD'; reason: string }
  | { type: 'RELEASE' }
  | { type: 'FOLLOW_UP'; note: string };

/** A change that the rules do not allow. The API answers it with a 409. */
export class RuleError extends Error {}

/** The step an order is really at, looking through a hold. */
export function stepOf(order: Pick<StageState, 'stage' | 'heldFrom'>): Step {
  if (order.stage !== 'ON_HOLD') return order.stage;
  if (order.heldFrom === null) throw new Error('An order on hold must say which step it left.');
  return order.heldFrom;
}

export function nextStep(step: Step): Step | null {
  return STEPS[STEPS.indexOf(step) + 1] ?? null;
}

export function stepsToGo(order: Pick<StageState, 'stage' | 'heldFrom'>): number {
  return STEPS.length - 1 - STEPS.indexOf(stepOf(order));
}

/** Someone outside the team has to act first, so the team can only chase. */
export function isWaitingOnOthers(stage: Stage): boolean {
  return stage === 'SUBMITTED' || stage === 'ON_HOLD';
}

/** Every rule about moving an order is here. Returns the new state, or throws a RuleError. */
export function applyChange(order: StageState, change: Change): StageState {
  if (order.stage === 'DELIVERED') {
    throw new RuleError('This order is delivered, so it can no longer change.');
  }

  switch (change.type) {
    case 'ADVANCE': {
      if (order.stage === 'ON_HOLD') {
        throw new RuleError('This order is on hold. Take it off hold before moving it on.');
      }
      return { stage: nextStep(order.stage)!, heldFrom: null, holdReason: null };
    }
    case 'HOLD': {
      if (order.stage === 'ON_HOLD') throw new RuleError('This order is already on hold.');
      const reason = change.reason.trim();
      if (!reason) throw new RuleError('Give a reason for the hold.');
      return { stage: 'ON_HOLD', heldFrom: order.stage, holdReason: reason };
    }
    case 'RELEASE': {
      if (order.stage !== 'ON_HOLD') throw new RuleError('This order is not on hold.');
      return { stage: stepOf(order), heldFrom: null, holdReason: null };
    }
    case 'FOLLOW_UP': {
      // Otherwise a note could hide work that is ours to do from the daily list.
      if (!isWaitingOnOthers(order.stage)) {
        throw new RuleError('Only an order that is submitted or on hold can be chased.');
      }
      if (!change.note.trim()) throw new RuleError('Say who you chased or what you found out.');
      return order;
    }
  }
}
