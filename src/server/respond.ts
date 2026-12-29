import { z } from 'zod';
import { RuleError } from '../rules/stages';
import { NotFoundError } from './orders';

const failure = (status: number, error: string) => Response.json({ error }, { status });

/** Runs an API handler and turns the errors we expect into clear answers. Anything else is a 500. */
export async function respond(handler: () => unknown): Promise<Response> {
  try {
    return Response.json(await handler());
  } catch (error) {
    if (error instanceof z.ZodError) return failure(400, error.issues.map((i) => i.message).join(' '));
    if (error instanceof SyntaxError) return failure(400, 'The request body is not valid JSON.');
    if (error instanceof NotFoundError) return failure(404, error.message);
    if (error instanceof RuleError) return failure(409, error.message);
    throw error;
  }
}
