import { describe, expect, it, vi } from 'vitest';
import { sendToDiscord } from './discord-webhook.ts';

const WEBHOOK = 'https://discord.test/api/webhooks/1/secret-token';

function okFetch() {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response(null, { status: 204 })),
  );
}

describe('sendToDiscord', () => {
  it('조각마다 순서대로 content를 POST한다', async () => {
    const fetchFn = okFetch();
    await sendToDiscord(['하나', '둘'], WEBHOOK, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    const bodies = fetchFn.mock.calls.map(([url, init]) => {
      expect(url).toBe(WEBHOOK);
      expect(init?.method).toBe('POST');
      return JSON.parse(init?.body as string) as unknown;
    });
    expect(bodies).toEqual([{ content: '하나' }, { content: '둘' }]);
  });

  it('HTTP 실패면 멈추고 에러에 웹훅 URL이 없다', async () => {
    const fetchFn = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response(null, { status: 400 })),
    );
    const sending = sendToDiscord(['하나', '둘'], WEBHOOK, fetchFn);
    await expect(sending).rejects.toThrow('1/2번째 조각 HTTP 400');
    await sending.catch((error: unknown) => {
      expect(String(error)).not.toContain('secret-token');
    });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('네트워크 오류의 원래 메시지(URL 포함 가능)를 내보내지 않는다', async () => {
    const fetchFn = vi.fn<typeof fetch>(() =>
      Promise.reject(new Error(`connect failed ${WEBHOOK}`)),
    );
    const sending = sendToDiscord(['하나'], WEBHOOK, fetchFn);
    await expect(sending).rejects.toThrow('1/1번째 조각 네트워크 오류');
    await sending.catch((error: unknown) => {
      expect(String(error)).not.toContain('secret-token');
    });
  });
});
