import { formatDay, type Day } from './dates';
import { SERVICES, dueDateOf, statusOf, type Order } from './orders';
import { STEPS, stepOf, type Stage, type Step } from './stages';

/**
 * All that a customer may see. The object below is written out field by field and never spreads the
 * order, so a column added later stays private until someone chooses to show it.
 */
export interface CustomerView {
  reference: string;
  service: string;
  headline: string;
  explanation: string;
  /** What to expect about timing. Null once the order is delivered. */
  timing: string | null;
  steps: { label: string; state: 'done' | 'current' | 'next' }[];
}

const STEP_LABELS: Record<Step, string> = {
  RECEIVED: 'Order received',
  DOCS_CHECKED: 'Documents checked',
  SUBMITTED: 'Sent to the issuing office',
  ISSUED: 'Document issued',
  DELIVERED: 'Delivered',
};

const WORDING: Record<Stage, { headline: string; explanation: string }> = {
  RECEIVED: {
    headline: 'We have received your order',
    explanation: 'Next, we check that your documents are complete.',
  },
  DOCS_CHECKED: {
    headline: 'We have checked your documents',
    explanation: 'Next, we send your application to the office that issues your document.',
  },
  SUBMITTED: {
    headline: 'Your application is with the issuing office',
    explanation: 'They are working on it. We will send you the document once they issue it.',
  },
  ISSUED: {
    headline: 'Your document is ready',
    explanation: 'The issuing office has finished. Next, we send the document to you.',
  },
  DELIVERED: {
    headline: 'Your document has been delivered',
    explanation: 'Your order is complete.',
  },
  ON_HOLD: {
    headline: 'Your order is paused',
    explanation:
      'We need to sort something out before we can carry on. If we need anything from you, our team will contact you.',
  },
};

function timingFor(order: Order, today: Day): string | null {
  if (order.stage === 'DELIVERED') return null;
  // No date for these two: a date we may not keep is worse than none.
  if (statusOf(order, today) === 'LATE') {
    return 'This is taking longer than we planned, and we are sorry about that. We are still working on it.';
  }
  if (order.stage === 'ON_HOLD') return 'We will have a delivery date once your order is moving again.';
  return `We aim to deliver it by ${formatDay(dueDateOf(order))}.`;
}

export function toCustomerView(order: Order, today: Day): CustomerView {
  const position = STEPS.indexOf(stepOf(order));
  const delivered = order.stage === 'DELIVERED';
  return {
    reference: order.reference,
    service: SERVICES[order.service].label,
    ...WORDING[order.stage],
    timing: timingFor(order, today),
    steps: STEPS.map((step, index) => ({
      label: STEP_LABELS[step],
      state: index < position || delivered ? 'done' : index === position ? 'current' : 'next',
    })),
  };
}
