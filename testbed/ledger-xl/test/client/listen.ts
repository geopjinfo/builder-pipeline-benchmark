import type { AddressInfo } from 'node:net';
import { LedgerClient } from '../../src/client/index.js';
import type { TestContext } from '../helpers.js';

/** Starts the test app on a free port and returns a client authenticated with the admin key. */
export async function listenAndConnect(ctx: TestContext): Promise<LedgerClient> {
  await ctx.app.listen({ port: 0, host: '127.0.0.1' });
  const address = ctx.app.server.address() as AddressInfo;
  return new LedgerClient({ baseUrl: `http://127.0.0.1:${address.port}`, apiKey: ctx.secret });
}
