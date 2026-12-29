import { getDailyList } from '@/server/orders';
import { respond } from '@/server/respond';

// Without this, Next.js would run it once at build time and serve that answer forever.
export const dynamic = 'force-dynamic';

export function GET() {
  return respond(getDailyList);
}
