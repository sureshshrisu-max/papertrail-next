import { getCustomerView } from '@/server/orders';
import { customerLookup } from '@/server/requests';
import { respond } from '@/server/respond';

/** A POST, although it only reads, so that email addresses stay out of web addresses and logs. */
export function POST(request: Request) {
  return respond(async () => {
    const { reference, email } = customerLookup.parse(await request.json());
    return getCustomerView(reference, email);
  });
}
