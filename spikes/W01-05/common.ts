import { Server, type ServerConfiguration } from "@hocuspocus/server";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";

export const STORE_DEBOUNCE_MS = 100;
export const STORE_MAX_DEBOUNCE_MS = 400;
const WAIT_TIMEOUT_MS = 3000;
const POLL_MS = 5;

export async function startServer(config: Partial<ServerConfiguration> = {}): Promise<Server> {
  const server = new Server({
    port: 0,
    quiet: true,
    stopOnSignals: false,
    debounce: STORE_DEBOUNCE_MS,
    maxDebounce: STORE_MAX_DEBOUNCE_MS,
    ...config,
  });
  await server.listen();
  return server;
}

export interface Client {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  stateless: string[];
  closes: number;
}

export function connect(server: Server, name: string, token = "anon"): Promise<Client> {
  const doc = new Y.Doc();
  const client: Client = { doc, provider: undefined as unknown as HocuspocusProvider, stateless: [], closes: 0 };
  return new Promise((resolve) => {
    client.provider = new HocuspocusProvider({
      url: `ws://127.0.0.1:${server.address.port}`,
      name,
      document: doc,
      token,
      onSynced: () => resolve(client),
      onStateless: ({ payload }) => client.stateless.push(payload),
      onClose: () => {
        client.closes += 1;
      },
    });
  });
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function waitFor(pred: () => boolean, timeout = WAIT_TIMEOUT_MS): Promise<number> {
  const start = performance.now();
  while (!pred()) {
    if (performance.now() - start > timeout) throw new Error("waitFor timeout");
    await sleep(POLL_MS);
  }
  return performance.now() - start;
}

export function section(title: string) {
  console.log(`\n## ${title}`);
}

export function check(label: string, ok: boolean, detail = "") {
  console.log(`- [${ok ? "OK" : "NG"}] ${label}${detail ? ` — ${detail}` : ""}`);
}
