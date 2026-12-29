import Link from 'next/link';
import type { ReactNode } from 'react';
import { today } from '@/config';
import { formatDay } from '@/rules/dates';

// These pages read the database, so they are built for each request and not once at build time.
export const dynamic = 'force-dynamic';

export default function TeamLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="bar">
        <strong>PaperTrail</strong>
        <nav>
          <Link href="/">All orders</Link>
          <Link href="/today">Today&rsquo;s list</Link>
        </nav>
        <span className="bar-date">Today is {formatDay(today())}</span>
      </header>
      <main>{children}</main>
    </>
  );
}
