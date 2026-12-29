import { changeOrder, getOrder } from '@/server/orders';
import { changeRequest } from '@/server/requests';
import { respond } from '@/server/respond';

type Context = { params: Promise<{ reference: string }> };

/** Every change goes through here, so the pages cannot do anything the API would refuse. */
export function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const { reference } = await params;
    const { actor, from, ...change } = changeRequest.parse(await request.json());
    changeOrder(reference, change, from, actor);
    return getOrder(reference);
  });
}
