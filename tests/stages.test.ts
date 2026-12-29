import { describe, expect, it } from 'vitest';
import { RuleError, STEPS, applyChange, type Change, type StageState, type Step } from '@/rules/stages';

const at = (stage: Step): StageState => ({ stage, heldFrom: null, holdReason: null });
const heldFrom = (step: Step): StageState => ({ stage: 'ON_HOLD', heldFrom: step, holdReason: 'Waiting' });

const advance: Change = { type: 'ADVANCE' };
const hold: Change = { type: 'HOLD', reason: 'Scan unreadable' };
const release: Change = { type: 'RELEASE' };
const followUp: Change = { type: 'FOLLOW_UP', note: 'Called the office' };

describe('moving on', () => {
  it('goes through all five steps in order', () => {
    const visited = [at('RECEIVED')];
    while (visited.at(-1)!.stage !== 'DELIVERED') visited.push(applyChange(visited.at(-1)!, advance));
    expect(visited.map((state) => state.stage)).toEqual(STEPS);
  });

  it('is refused while the order is on hold', () => {
    expect(() => applyChange(heldFrom('SUBMITTED'), advance)).toThrow('Take it off hold');
  });
});

describe('holds', () => {
  it.each(STEPS.filter((step) => step !== 'DELIVERED'))('go back to %s when they end', (step) => {
    const held = applyChange(at(step), hold);
    expect(held).toEqual({ stage: 'ON_HOLD', heldFrom: step, holdReason: 'Scan unreadable' });
    expect(applyChange(held, release)).toEqual(at(step));
  });

  it('need a reason that is more than spaces', () => {
    expect(() => applyChange(at('RECEIVED'), { type: 'HOLD', reason: '   ' })).toThrow('Give a reason');
  });

  it('cannot be stacked, which would lose the step to go back to', () => {
    expect(() => applyChange(heldFrom('RECEIVED'), hold)).toThrow('already on hold');
  });

  it('cannot be ended when there is none', () => {
    expect(() => applyChange(at('ISSUED'), release)).toThrow('not on hold');
  });
});

describe('following up', () => {
  it('leaves the order where it is', () => {
    expect(applyChange(at('SUBMITTED'), followUp)).toEqual(at('SUBMITTED'));
    expect(applyChange(heldFrom('RECEIVED'), followUp)).toEqual(heldFrom('RECEIVED'));
  });

  it.each(['RECEIVED', 'DOCS_CHECKED', 'ISSUED'] as const)('is refused at %s, where the work is ours', (step) => {
    expect(() => applyChange(at(step), followUp)).toThrow(RuleError);
  });
});

it.each([advance, hold, release, followUp])('a delivered order refuses $type', (change) => {
  expect(() => applyChange(at('DELIVERED'), change)).toThrow(RuleError);
});
