# PaperTrail

Order tracking for a service that gets people official documents. The operations team sees which
orders are late or at risk and moves them along. Customers can look up their own order.

## Run it

You need Node.js 22.12 or newer. There is no database to install: SQLite is a file.

```
npm install
npm start
npm test
```

Then open:

- <http://localhost:3000>: all orders, for the team
- <http://localhost:3000/today>: today's list (Part 2)
- <http://localhost:3000/status>: the customer page. Try `PT-1006` with `tom.becker@example.com`

The database is created and filled with the sample orders the first time the app reads it. Changes are
kept between runs. To go back to the sample data, stop the app and run `npm run db:reset`.
`npm run dev` runs the app with live reload.

**To change today's date,** edit `TODAY` in [src/config.ts](src/config.ts). To look at another day without
editing, set the `PAPERTRAIL_TODAY` environment variable, for example to `2027-01-13`.

## How it is built

One Next.js app in TypeScript, with Drizzle ORM and SQLite.

| Folder | What is in it |
| --- | --- |
| `src/rules` | The rules, as plain functions: working days, stages, late and at risk, the daily list, what customers see. No database and no framework. |
| `src/db` | The tables, and opening the database. |
| `src/server` | Reading and changing orders. Every change goes through one function, `changeOrder`. |
| `src/app` | The pages, and the API under `src/app/api`. |
| `tests` | Tests for the rules, and tests that call the real API handlers. |

Due dates and statuses are worked out when they are needed and never stored, so they cannot go stale.

## Choices where the rules or data were unclear

**Dates**

- An order due today is at risk. It is late from the next day.
- **A hold does not stop the clock.** The customer is still waiting, and stopping it would hide orders
  that have been forgotten. PT-1009 is on hold and late.
- An order received at the weekend starts counting on Monday (PT-1006). 25 December and 1 January count
  as working days, because the brief says to ignore public holidays.
- Late and at risk follow our own due date, as the brief says. If the customer needs the document before
  that, the order gets its own warning (PT-1007, PT-1008, PT-1011).
- A delivered order is not shown as late, even if it was (PT-1005).

**Changes**

- Every change says which stage the person was looking at. If the order has moved since, the change is
  refused. Without this, two people pressing "next" together would skip a stage.
- Orders cannot move backwards, because the brief only describes moving forward.
- Only submitted and on-hold orders can be marked as chased. Anywhere else the next step is ours, and a
  note could hide our own work.
- Sample orders start with an empty history. The app does not make up changes it did not see.

**Untidy data**

- PT-1003's email has capitals and a trailing space. Emails are cleaned on import, and customers can type
  theirs in any case.
- PT-1009 is on hold with no reason. It is kept and flagged. New holds need a reason.
- PT-1007 and PT-1008 look like one order entered twice. Both are kept and flagged, because only the
  customer knows whether they wanted two.
- An unknown stage or an impossible date stops the import and names the order. Guessing would give the
  team a wrong due date.

**What customers see**

- The stage in plain words, what happens next, and the date we aim for.
- Not the hold reason (staff write it for each other), staff names, or that we suspect a duplicate.
- No date for a late or paused order, because we might not keep it. A late order gets an apology.
- A wrong email and an unknown reference get the same answer, so nobody can find out which orders exist.

## Part 2: which 10 orders?

**How it picks.** *Today's list* ranks orders by spare days: working days until the deadline, minus one for
each step left. An order due tomorrow with four steps to go beats one due today with two. The deadline is our
due date, or the customer's date if that is sooner, which brings up PT-1011. Late or at-risk documents that
only need sending come first, because one step finishes them.

It skips work that would waste a slot: orders at the issuing office with time to spare, likely duplicates, and
anything chased in the last 2 working days. She records the chase on the order, and it returns by itself.
Everything skipped is listed with the reason.

**Where it picks badly.** Lateness always raises an order. In a bad week, ten very late orders fill the list,
and one that could still be on time today is left out and becomes late too.

**What I would ask first.** Is one more late order worse than an old one getting later? How long does each step
really take? I count one day for each, but an issuing office surely takes longer. How soon is it worth chasing
again?

## The tool that was new to me: Drizzle ORM

> **TODO before submitting:** how you learned it, and one thing that confused you.

## How I used AI

> **TODO before submitting:** what it did, what you checked, and one thing it got wrong or you changed.

## What is unfinished, and what I would do next

- **There is no login.** Anyone who can open the site can open the team's pages and see customer emails.
  This has to come before real use.
- The customer lookup does not limit attempts, and references are easy to guess, so someone who knows a
  customer's email could find their order.
- There is no way to cancel an order, so a confirmed duplicate can only be put on hold.
- A move made by mistake cannot be undone.
- The customer page does not say what is needed when an order is paused. I would add an optional message for
  the customer to the hold form.
- Only the rules and the API have automated tests. The pages were checked by hand in a browser.
- Orders can only be added through the sample file.

> **TODO before submitting:** roughly how long you spent.
