import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BLOCK, CommentFixture } from './support/comment-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const CONFLICT = 409;

let c: CommentFixture;

beforeAll(async () => {
  c = await CommentFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await c.stop();
});

function pin(itemKey = randomUUID(), x = 0.25, y = 0.75) {
  return { type: 'pin', itemKey, x, y } as const;
}

describe('캔버스 댓글 핀 (CM-1b · CM+1)', () => {
  it('요소 id와 상대 위치로 대화를 달고 목록에 핀으로 보인다', async () => {
    const { writer } = await c.team();
    const target = pin();
    const thread = await c.create(writer, '이 버튼 크기 확인', target);
    expect(thread.target).toEqual(target);
    expect((await c.threads(writer))[0]?.target).toEqual(target);
  });

  it('0 ~ 1 밖 상대 위치는 400', async () => {
    const { writer } = await c.team();
    const res = await c.call(writer, '', {
      target: { ...pin(), x: 1.5 },
      body: '밖',
    });
    expect(res.status).toBe(BAD_REQUEST);
  });

  it('팀원 누구나 핀을 다른 요소 · 자리로 옮긴다', async () => {
    const { writer, haneul } = await c.team();
    const thread = await c.create(writer, '옮길 핀', pin());
    const moved = pin(randomUUID(), 0.5, 0.1);
    const res = await c.call(
      haneul,
      `/${thread.id}/pin`,
      { pin: moved, targetLabel: '로그인 버튼' },
      'PATCH',
    );
    expect(res.status).toBe(NO_CONTENT);
    expect((await c.threads(writer))[0]).toMatchObject({
      target: moved,
      targetLabel: '로그인 버튼',
    });
  });

  it('블록 댓글은 핀으로 옮길 수 없고(409), 없는 대화 · 다른 팀은 404', async () => {
    const { writer } = await c.team();
    const block = await c.create(writer, '블록', BLOCK);
    const res = await c.call(
      writer,
      `/${block.id}/pin`,
      { pin: pin() },
      'PATCH',
    );
    expect(res.status).toBe(CONFLICT);
    expect((await c.threads(writer))[0]?.target).toEqual(BLOCK);

    const missing = await c.call(
      writer,
      `/${randomUUID()}/pin`,
      { pin: pin() },
      'PATCH',
    );
    expect(missing.status).toBe(NOT_FOUND);
    const thread = await c.create(writer, '핀', pin());
    const stranger = await c.fx.team();
    const foreign = await c.call(
      { ...stranger, ws: writer.ws },
      `/${thread.id}/pin`,
      { pin: pin() },
      'PATCH',
    );
    expect(foreign.status).toBe(NOT_FOUND);
  });
});
