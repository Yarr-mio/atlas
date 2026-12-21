import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BLOCK, CommentFixture } from './support/comment-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const CONFLICT = 409;
const MOVED = 'BQYHCA==';
const PIN = { type: 'pin', itemKey: randomUUID(), x: 0.5, y: 0.5 } as const;

let c: CommentFixture;

beforeAll(async () => {
  c = await CommentFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await c.stop();
});

function move(threadId: string, position: string) {
  return [`/${threadId}/position`, { position }, 'PATCH'] as const;
}

describe('블록 대화 위치 고치기 (CM-7, W10 결정 3)', () => {
  it('팀원 누구나 블록 대화를 새 블록 위치로 덮어쓰고, 같은 위치로 다시 써도 같다', async () => {
    const { writer, haneul } = await c.team();
    const thread = await c.create(writer, '종류 바꾼 블록');
    for (const caller of [haneul, writer]) {
      const res = await c.call(caller, ...move(thread.id, MOVED));
      expect(res.status).toBe(NO_CONTENT);
    }
    expect((await c.threads(writer))[0]?.target).toEqual({
      type: 'block',
      position: MOVED,
    });
  });

  it('깨진 위치는 400, 핀 대화는 409, 없는 대화 · 다른 팀은 404', async () => {
    const { writer } = await c.team();
    const block = await c.create(writer, '블록', BLOCK);
    expect((await c.call(writer, ...move(block.id, '!!'))).status).toBe(
      BAD_REQUEST,
    );
    const pin = await c.create(writer, '핀', PIN);
    expect((await c.call(writer, ...move(pin.id, MOVED))).status).toBe(
      CONFLICT,
    );
    expect((await c.call(writer, ...move(randomUUID(), MOVED))).status).toBe(
      NOT_FOUND,
    );

    const stranger = await c.fx.team();
    const foreign = await c.call(
      { ...stranger, ws: writer.ws },
      ...move(block.id, MOVED),
    );
    expect(foreign.status).toBe(NOT_FOUND);
    expect(
      (await c.threads(writer)).map(({ target }) => target),
    ).toContainEqual(BLOCK);
  });
});
