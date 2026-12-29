import { getOrder } from '@/server/orders';
import { respond } from '@/server/respond';

type Context = { params: Promise<{ reference: string }> };

export function GET(_request: Request, { params }: Context) {
  return respond(async () => getOrder((await params).reference));
}
