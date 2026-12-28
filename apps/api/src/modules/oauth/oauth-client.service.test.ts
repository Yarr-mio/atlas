import { describe, expect, it, vi } from 'vitest';
import type { Database } from '@/infra/prisma/index.ts';
import type { CimdFetcher } from '@/modules/oauth/cimd-fetch.ts';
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
const PUBLIC_DNS = () =>
  Promise.resolve([{ address: '93.184.216.34', family: 4 }]);

describe('OAuthClientService', () => {
  it('DCR로 클라이언트를 등록하고 unverified · 화이트리스트 메타 · 만료시각으로 저장한다', async () => {
    const { db, oAuthClient } = createFakeDb();
    const service = new OAuthClientService(db);
    const created = await service.registerDcr({
      client_name: 'My CLI',
      redirect_uris: ['http://127.0.0.1/callback'],
      junk_payload: 'x'.repeat(1000),
    });
    expect(created.client_id.startsWith('dcr_')).toBe(true);
    expect(created.client_name).toBe('My CLI');
    expect(oAuthClient.create).toHaveBeenCalledOnce();
    const saved = oAuthClient.create.mock.calls[0]?.[0] as {
      data: { metadataJson: Record<string, unknown>; expiresAt: Date | null };
    };
    expect(saved.data.metadataJson['junk_payload']).toBeUndefined();
    expect(saved.data.expiresAt).toBeInstanceOf(Date);
  });

  it.each([
    ['글자 방향 바꾸기', 'Claude Code\u202Eppa'],
    ['보이지 않는 문자', 'Claude\u200B Code'],
    ['줄바꿈', 'Claude Code\n확인된 앱'],
    ['줄 구분자', 'Claude Code\u2028확인된 앱'],
    ['제어 문자', 'Claude\u0007Code'],
    ['한글 채움 문자', 'Claude Code\u3164'],
  ])(
    '앱 이름에 %s 문자가 있으면 DCR · CIMD 모두 거부한다',
    async (_label, name) => {
      const { db, oAuthClient } = createFakeDb();
      const fetcher = vi.fn<typeof fetch>(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              client_id: CIMD_URL,
              client_name: name,
              redirect_uris: ['http://127.0.0.1/callback'],
            }),
            { status: 200 },
          ),
        ),
      );
      const service = new OAuthClientService(db, fetcher, PUBLIC_DNS);
      await expect(
        service.registerDcr({
          client_name: name,
          redirect_uris: ['http://127.0.0.1/callback'],
        }),
      ).rejects.toMatchObject({ code: 'invalid_client_metadata' });
      await expect(service.resolveClient(CIMD_URL)).rejects.toMatchObject({
        code: 'invalid_client_metadata',
      });
      expect(oAuthClient.create).not.toHaveBeenCalled();
      expect(oAuthClient.upsert).not.toHaveBeenCalled();
    },
  );

  it('앱 이름의 이어진 공백은 한 칸으로 줄여 저장한다', async () => {
    const { db } = createFakeDb();
    const created = await new OAuthClientService(db).registerDcr({
      client_name: '  My\u00A0\u2003  CLI ',
      redirect_uris: ['http://127.0.0.1/callback'],
    });
    expect(created.client_name).toBe('My CLI');
  });

  it('CIMD 문서를 가져와 verified=false로 캐시하고 재호출 시 fetch를 생략한다', async () => {
    const { db } = createFakeDb();
    const fetcher = vi.fn<CimdFetcher>(() =>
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
    const service = new OAuthClientService(db, fetcher, PUBLIC_DNS);

    const first = await service.resolveClient(CIMD_URL);
    expect(first.verified).toBe(false);
    expect(first.kind).toBe('cimd');
    expect(first.clientName).toBe('Claude Code');

    const second = await service.resolveClient(CIMD_URL);
    expect(second.clientId).toBe(CIMD_URL);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('CIMD 문서의 client_id 불일치 · 사설 URL · 사설 DNS IP를 거부한다', async () => {
    const { db } = createFakeDb();
    const fetcher = vi.fn<CimdFetcher>(() =>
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
    const service = new OAuthClientService(db, fetcher, PUBLIC_DNS);

    await expect(service.resolveClient(CIMD_URL)).rejects.toThrow(
      OAuthProtocolError,
    );
    await expect(
      service.resolveClient('https://127.0.0.1/client.json'),
    ).rejects.toThrow(OAuthProtocolError);

    const imdsLookup = vi.fn(() =>
      Promise.resolve([{ address: '169.254.169.254', family: 4 }]),
    );
    const ssrfFetcher = vi.fn<CimdFetcher>();
    const ssrfService = new OAuthClientService(db, ssrfFetcher, imdsLookup);
    await expect(ssrfService.resolveClient(CIMD_URL)).rejects.toThrow(
      OAuthProtocolError,
    );
    expect(ssrfFetcher).not.toHaveBeenCalled();
  });

  it.each([
    ['실패 응답', () => new Response('없음', { status: 404 })],
    ['정상 응답', () => Response.json({ client_id: '다른 앱' })],
  ])('%s을 받은 뒤 연결을 끊는다', async (_name, respond) => {
    const { db } = createFakeDb();
    const signals: AbortSignal[] = [];
    const fetcher: CimdFetcher = (_url, { signal }) => {
      signals.push(signal);
      return Promise.resolve(respond());
    };
    const service = new OAuthClientService(db, fetcher, PUBLIC_DNS);

    await expect(service.resolveClient(CIMD_URL)).rejects.toThrow(
      OAuthProtocolError,
    );
    expect(signals.map(({ aborted }) => aborted)).toEqual([true]);
  });

  it('CIMD 문서는 검사한 주소로만 연결하고 이름을 다시 조회하지 않는다', async () => {
    const { db } = createFakeDb();
    const lookup = vi
      .fn(PUBLIC_DNS)
      .mockImplementationOnce(PUBLIC_DNS)
      .mockImplementation(() =>
        Promise.resolve([{ address: '10.0.0.5', family: 4 }]),
      );
    const fetcher = vi.fn<CimdFetcher>(() =>
      Promise.resolve(
        Response.json({
          client_id: CIMD_URL,
          client_name: 'Claude Code',
          redirect_uris: ['http://127.0.0.1/callback'],
        }),
      ),
    );

    await new OAuthClientService(db, fetcher, lookup).resolveClient(CIMD_URL);

    expect(lookup).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]?.[1].addresses).toEqual([
      { address: '93.184.216.34', family: 4 },
    ]);
  });

  it('CIMD 스트림 응답이 64KB를 넘으면 끝까지 읽지 않고 중단한다', async () => {
    const { db } = createFakeDb();
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(40_000));
        if (pulled >= 10) {
          controller.close();
        }
      },
    });
    const fetcher = vi.fn<CimdFetcher>(() =>
      Promise.resolve(new Response(stream, { status: 200 })),
    );
    const service = new OAuthClientService(db, fetcher, PUBLIC_DNS);

    await expect(service.resolveClient(CIMD_URL)).rejects.toThrow(
      OAuthProtocolError,
    );
    expect(pulled).toBeLessThan(4);
  });
});
