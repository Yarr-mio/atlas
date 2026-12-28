import {
  createServer,
  request as httpRequest,
  type RequestListener,
  type RequestOptions,
  type Server,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { createServer as createTcpServer } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPinned } from '@/modules/oauth/cimd-fetch.ts';

const transport = vi.hoisted(() => ({
  plain: true,
  options: [] as object[],
}));

/** 인증서 없이 시험하려고 HTTPS만 HTTP로 바꾼다. 주소 고정(lookup)은 실제 연결에 그대로 쓰인다 */
vi.mock('node:https', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:https')>();
  return {
    ...original,
    request: (url: URL, options: RequestOptions, onResponse: never) => {
      transport.options.push(options);
      return transport.plain
        ? httpRequest(
            url.href.replace('https:', 'http:'),
            { ...options, agent: undefined },
            onResponse,
          )
        : original.request(url, options, onResponse);
    },
  };
});

const LOOPBACK = { address: '127.0.0.1', family: 4 };
/** 시험 서버는 IPv4로만 듣고 있어 연결이 거절되는 주소 */
const UNREACHABLE_IPV6 = { address: '::1', family: 6 };
/** DNS에 없는 이름. 고정한 주소를 쓰지 않으면 연결 자체가 안 된다 */
const HOST = 'cimd.invalid';
const TLS_WAIT_MS = 5_000;

const servers: { close: () => unknown }[] = [];

afterEach(() => {
  transport.plain = true;
  transport.options = [];
  for (const server of servers.splice(0)) {
    server.close();
  }
});

async function listen(server: Server | ReturnType<typeof createTcpServer>) {
  servers.push(server);
  await new Promise<void>((resolve) => {
    server.listen(0, LOOPBACK.address, resolve);
  });
  return (server.address() as AddressInfo).port;
}

async function serve(listener: RequestListener): Promise<string> {
  const port = await listen(createServer(listener));
  return `https://${HOST}:${port}/client.json`;
}

describe('fetchPinned', () => {
  it('이름을 다시 조회하지 않고 받은 주소로 연결한다', async () => {
    const hosts: (string | undefined)[] = [];
    const url = await serve((req, res) => {
      hosts.push(req.headers.host);
      res.setHeader('content-type', 'application/json');
      res.end('{"client_name":"앱"}');
    });

    const response = await fetchPinned(url, {
      addresses: [LOOPBACK],
      signal: AbortSignal.timeout(TLS_WAIT_MS),
    });

    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual({ client_name: '앱' });
    expect(hosts).toEqual([new URL(url).host]);
  });

  it('첫 주소로 연결되지 않으면 다음 주소로 연결한다', async () => {
    const url = await serve((_req, res) => res.end('ok'));
    const response = await fetchPinned(url, {
      addresses: [UNREACHABLE_IPV6, LOOPBACK],
      signal: AbortSignal.timeout(TLS_WAIT_MS),
    });
    expect(await response.text()).toBe('ok');
  });

  it('다른 주소로 넘기는 응답을 따라가지 않는다', async () => {
    let calls = 0;
    const url = await serve((_req, res) => {
      calls += 1;
      res.writeHead(302, { location: 'http://127.0.0.1/internal' });
      res.end();
    });

    const response = await fetchPinned(url, {
      addresses: [LOOPBACK],
      signal: AbortSignal.timeout(TLS_WAIT_MS),
    });

    expect(response.ok).toBe(false);
    expect(calls).toBe(1);
  });

  it('중단하면 기다리지 않고 실패한다', async () => {
    const url = await serve(() => undefined);
    const controller = new AbortController();
    const pending = fetchPinned(url, {
      addresses: [LOOPBACK],
      signal: controller.signal,
    });
    controller.abort();
    await expect(pending).rejects.toThrow();
  });

  it('중단하면 읽지 않은 응답의 연결도 끊는다', async () => {
    let closed = (): void => undefined;
    const disconnected = new Promise<void>((resolve) => {
      closed = resolve;
    });
    const url = await serve((_req, res) => {
      res.on('close', closed);
      res.writeHead(404);
      res.write('끝나지 않는 본문');
    });
    const controller = new AbortController();
    const response = await fetchPinned(url, {
      addresses: [LOOPBACK],
      signal: controller.signal,
    });
    expect(response.status).toBe(404);

    controller.abort();
    await disconnected;
  });

  it('다른 프로토콜로 바꾸자는 응답은 기다리지 않고 실패한다', async () => {
    const port = await listen(
      createTcpServer((socket) => {
        socket.on('error', () => undefined);
        socket.once('data', () => {
          socket.write(
            'HTTP/1.1 101 Switching Protocols\r\nconnection: upgrade\r\nupgrade: x\r\n\r\n',
          );
        });
      }),
    );
    await expect(
      fetchPinned(`https://${HOST}:${port}/client.json`, {
        addresses: [LOOPBACK],
        signal: AbortSignal.timeout(TLS_WAIT_MS),
      }),
    ).rejects.toThrow();
  });

  it('TLS 인증서 확인을 끄지 않는다', async () => {
    const url = await serve((_req, res) => res.end('ok'));
    await fetchPinned(url, {
      addresses: [LOOPBACK],
      signal: AbortSignal.timeout(TLS_WAIT_MS),
    });
    expect(transport.options).toHaveLength(1);
    expect(transport.options[0]).not.toHaveProperty('rejectUnauthorized');
    expect(transport.options[0]).not.toHaveProperty('checkServerIdentity');
  });

  it('TLS에서는 원래 이름을 알리고, 연결이 끊기면 실패한다', async () => {
    transport.plain = false;
    const received: Buffer[] = [];
    const port = await listen(
      createTcpServer((socket) => {
        socket.on('error', () => undefined);
        socket.once('data', (chunk: Buffer) => {
          received.push(chunk);
          socket.destroy();
        });
      }),
    );

    await expect(
      fetchPinned(`https://${HOST}:${port}/client.json`, {
        addresses: [LOOPBACK],
        signal: AbortSignal.timeout(TLS_WAIT_MS),
      }),
    ).rejects.toThrow();
    expect(Buffer.concat(received).toString('latin1')).toContain(HOST);
  });
});
