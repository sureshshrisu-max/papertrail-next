'use client';

import { useState, type FormEvent } from 'react';
import type { CustomerView } from '@/rules/customerView';

const STEP_NOTES = { done: 'done', current: 'you are here', next: '' };

export function StatusLookup() {
  const [order, setOrder] = useState<CustomerView | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function lookUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const response = await fetch('/api/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      const body = await response.json();
      if (response.ok) setOrder(body);
      else setError(body.error);
    } catch {
      setError('Something went wrong on our side. Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <form onSubmit={lookUp} className="lookup">
        <label>
          Order reference
          <input name="reference" placeholder="PT-1234" required maxLength={50} autoComplete="off" />
        </label>
        <label>
          Email address
          <input name="email" type="email" required maxLength={254} autoComplete="email" />
        </label>
        <button disabled={loading}>{loading ? 'Looking…' : 'Find my order'}</button>
      </form>

      <div aria-live="polite">
        {error && <p className="error">{error}</p>}
        {order && (
          <section className="panel">
            <p className="quiet">
              {order.service}, order {order.reference}
            </p>
            <h2>{order.headline}</h2>
            <p>{order.explanation}</p>
            {order.timing && <p>{order.timing}</p>}
            <ol className="steps">
              {order.steps.map((step) => (
                <li key={step.label} className={step.state}>
                  {step.label}
                  {STEP_NOTES[step.state] && <span className="quiet"> ({STEP_NOTES[step.state]})</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </>
  );
}
