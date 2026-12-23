import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/infra/prisma/index.ts';
import { OAuthClientService } from '@/modules/oauth/oauth-client.service.ts';
import { OAuthProtocolError } from '@/modules/oauth/oauth-error.ts';

function createFakeDb(initial?: Record<string, Record<string, unknown>>) {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initial ?? {}),
  );
  const oAuthClient = {
    findUnique: vi.fn(({ where }: { where: { clientId: string } }) =>
      Promise.resolve(store.get(where.clientId) ?? null),
    ),
    create: vi.fn(({ data }: { data: Record<string, unknown> }) => {
      const clientId = String(data['clientId']);
      store.set(clientId, data);
      return Promise.resolve(data);
    }),
    upsert: vi.fn(
      ({
        where,
        create,
      }: {
        where: { clientId: string };
        create: Record<string, unknown>;
      }) => {
        store.set(where.clientId, create);
        return Promise.resolve(create);
      },
    ),
  };
  return {
    db: { global: { oAuthClient } } as unknown as Database,
    oAuthClient,
  };
}

const CIMD_URL = 'https://claude.example.com/oauth/client.json';

describe('OAuthClientService', () => {
  it('DCR로 클라이언트를 등록하고 unverified로 저장한다', async () => {
    const { db, oAuthClient } = createFakeDb();
    const service = new OAuthClientService(db);
    const created = await service.registerDcr({
      client_name: 'My CLI',
      redirect_uris: ['http://127.0.0.1/callback'],
    });
    expect(created.client_id.startsWith('dcr_')).toBe(true);
    expect(created.client_name).toBe('My CLI');
    expect(oAuthClient.create).toHaveBeenCalledOnce();
  });

  it('CIMD 문서를 가져와 verified로 캐시하고 재호출 시 fetch를 생략한다', async () => {
    const { db } = createFakeDb();
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            client_id: CIMD_URL,
            client_name: 'Claude Code',
            redirect_uris: ['http://127.0.0.1/callback'],
          }),
          { status: 200 },
        ),
      ),
    );
    const service = new OAuthClientService(db, fetcher);

    const first = await service.resolveClient(CIMD_URL);
    expect(first.verified).toBe(true);
    expect(first.kind).toBe('cimd');
    expect(first.clientName).toBe('Claude Code');

    const second = await service.resolveClient(CIMD_URL);
    expect(second.clientId).toBe(CIMD_URL);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('CIMD 문서의 client_id 불일치와 사설 URL을 거부한다', async () => {
    const { db } = createFakeDb();
    const fetcher = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            client_id: 'https://other.example.com/client.json',
            client_name: 'Spoofed',
            redirect_uris: ['http://127.0.0.1/callback'],
          }),
          { status: 200 },
        ),
      ),
    );
    const service = new OAuthClientService(db, fetcher);

    await expect(service.resolveClient(CIMD_URL)).rejects.toThrow(
      OAuthProtocolError,
    );
    await expect(
      service.resolveClient('https://127.0.0.1/client.json'),
    ).rejects.toThrow(OAuthProtocolError);
  });
});
