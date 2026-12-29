import type { Metadata } from 'next';
import { StatusLookup } from '@/components/StatusLookup';

export const metadata: Metadata = { title: 'Track your order | PaperTrail' };

// Outside the (team) folder on purpose: customers get no links to the team's pages.
export default function StatusPage() {
  return (
    <main className="narrow">
      <h1>Track your order</h1>
      <p>Enter your order reference and the email address you ordered with.</p>
      <StatusLookup />
    </main>
  );
}
