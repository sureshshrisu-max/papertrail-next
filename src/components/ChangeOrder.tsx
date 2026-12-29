'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  STAGE_LABELS,
  isWaitingOnOthers,
  nextStep,
  type Change,
  type Stage,
  type Step,
} from '@/rules/stages';

const NAME_KEY = 'papertrail-name';

interface Props {
  reference: string;
  stage: Stage;
  heldFrom: Step | null;
}

/** The buttons for changing an order. They only offer what the rules allow, and the server checks again. */
export function ChangeOrder({ reference, stage, heldFrom }: Props) {
  const router = useRouter();
  const [actor, setActor] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // The browser remembers the name. It is read after the first render, as the server cannot know it.
  useEffect(() => setActor(localStorage.getItem(NAME_KEY) ?? ''), []);

  if (stage === 'DELIVERED') return <p>This order is delivered, so there is nothing left to do.</p>;

  async function send(change: Change): Promise<boolean> {
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/orders/${reference}/changes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...change, from: stage, actor }),
      });
      if (!response.ok) setError((await response.json()).error);
      else localStorage.setItem(NAME_KEY, actor.trim());
      // After a refusal too: it may mean this page is showing an old stage.
      router.refresh();
      return response.ok;
    } catch {
      setError('Could not reach the server, so nothing was saved. Try again.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  /** Sends the text box of a form, and empties it once the change is saved. */
  function sendText(toChange: (text: string) => Change) {
    return async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const text = String(new FormData(form).get('text'));
      if (await send(toChange(text))) form.reset();
    };
  }

  return (
    <section className="panel">
      <h2>Change this order</h2>
      <label>
        Your name, for the history
        <input value={actor} onChange={(e) => setActor(e.target.value)} maxLength={100} autoComplete="name" />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <fieldset disabled={saving}>
        {stage === 'ON_HOLD' ? (
          <button type="button" onClick={() => send({ type: 'RELEASE' })}>
            Take off hold, back to {STAGE_LABELS[heldFrom!]}
          </button>
        ) : (
          <button type="button" onClick={() => send({ type: 'ADVANCE' })}>
            Move to {STAGE_LABELS[nextStep(stage)!]}
          </button>
        )}

        {isWaitingOnOthers(stage) && (
          <form onSubmit={sendText((note) => ({ type: 'FOLLOW_UP', note }))}>
            <label>
              Chased someone? Say who, and what they said
              <input name="text" maxLength={500} />
            </label>
            <button className="secondary">Record it</button>
          </form>
        )}

        {stage !== 'ON_HOLD' && (
          <form onSubmit={sendText((reason) => ({ type: 'HOLD', reason }))}>
            <label>
              Reason for a hold
              <input name="text" maxLength={500} />
            </label>
            <button className="secondary">Put on hold</button>
          </form>
        )}
      </fieldset>
    </section>
  );
}
