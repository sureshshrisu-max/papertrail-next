import { listOrders } from '@/server/orders';
import { orderFilter } from '@/server/requests';
import { respond } from '@/server/respond';

export function GET(request: Request) {
  return respond(() => {
    const query = Object.fromEntries(new URL(request.url).searchParams);
    return listOrders(orderFilter.parse(query));
  });
}
