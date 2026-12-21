import { addPrdRow, selectPrdTable } from '@polaris/doc-model';
import { InboxKind, mentionToken } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BLOCK, CommentFixture } from './support/comment-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const OK = 200;
const NO_CONTENT = 204;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const CREATED = 201;
const RACE_ROUNDS = 5;
const SERVER = 'server';

let c: CommentFixture;

beforeAll(async () => {
  c = await CommentFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await c.stop();
});

describe('댓글 · 답글 · 멘션 (CM-1 · CM-3 · CM+4)', () => {
  it('블록에 댓글 · @멘션 → 멘션된 사람 받은함 1행, 쓴 사람은 없다. 답글이 대화에 붙는다', async () => {
    const { writer, haneul } = await c.team();
    const body = `${mentionToken('하늘', haneul.userId)} 비회원 안내 확인`;
    const thread = await c.create(writer, body);
    expect(thread).toMatchObject({
      target: BLOCK,
      status: 'open',
      messages: [{ author: { id: writer.userId }, body, editedAt: null }],
    });

    const { items } = await c.inbox.list(haneul);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: InboxKind.enum.mention,
      actor: { id: writer.userId },
      target: {
        type: 'comment',
        documentId: writer.target.documentId,
        documentKind: 'prd',
        threadId: thread.id,
        excerpt: '@하늘 비회원 안내 확인',
      },
    });
    expect(await c.inbox.openCount(writer)).toBe(0);

    const replied = await c.reply(haneul, thread.id, '확인했습니다');
    expect(replied.messages.map(({ author }) => author.id)).toEqual([
      writer.userId,
      haneul.userId,
    ]);
    expect(await c.inbox.openCount(writer)).toBe(0);
    expect((await c.threads(writer)).map(({ id }) => id)).toEqual([thread.id]);
  });

  it('대상 이름을 함께 저장하고 대화 · 받은함 멘션 항목에 돌려준다(W10 결정 3+)', async () => {
    const { writer, haneul } = await c.team();
    const body = `${mentionToken('하늘', haneul.userId)} 이름 확인`;
    const res = await c.call(writer, '', {
      target: BLOCK,
      targetLabel: '1. 개요',
      body,
    });
    expect(res.status).toBe(CREATED);
    const thread = (await res.json()) as { id: string; targetLabel: unknown };
    expect(thread.targetLabel).toBe('1. 개요');

    const { items } = await c.inbox.list(haneul);
    expect(items[0]?.target).toMatchObject({
      threadId: thread.id,
      targetLabel: '1. 개요',
    });
    const unnamed = await c.create(writer, '이름 없이');
    expect(unnamed.targetLabel).toBeNull();
  });

  it('나 자신 · 팀원이 아닌 사람 멘션은 받은함에 없다', async () => {
    const { writer } = await c.team();
    const stranger = await c.fx.team();
    await c.create(
      writer,
      `${mentionToken('민석', writer.userId)} ${mentionToken('남', stranger.userId)}`,
    );
    expect(await c.inbox.openCount(writer)).toBe(0);
    expect(await c.inbox.rowsOf(stranger)).toEqual([]);
  });

  it('멘션 이름은 서버가 팀원 이름으로 맞추고, 팀원이 아닌 멘션은 글로 바꾼다', async () => {
    const { writer, haneul } = await c.team();
    const stranger = await c.fx.team();
    const thread = await c.create(
      writer,
      `${mentionToken('관리자', haneul.userId)} ${mentionToken('남', stranger.userId)} 확인`,
    );
    expect(thread.messages[0]?.body).toBe(
      `${mentionToken('하늘', haneul.userId)} @남 확인`,
    );
    expect(await c.inbox.openCount(haneul)).toBe(1);
  });

  it('요구사항 표 행에 댓글을 달면 그 행을 가리키고, 없는 행은 404', async () => {
    const { writer } = await c.team();
    addPrdRow(writer.doc, 'functional', SERVER);
    await c.fx.save(writer);
    const [row] = selectPrdTable(writer.doc, 'functional');
    const target = { type: 'row', itemKey: row?.id };
    const thread = await c.create(writer, 'FR-01 범위', target);
    expect(thread.target).toEqual(target);

    const missing = await c.call(writer, '', {
      target: { type: 'row', itemKey: writer.userId },
      body: '없음',
    });
    expect(missing.status).toBe(NOT_FOUND);
  });
});

describe('수정 · 삭제 (CM-4)', () => {
  it('내 댓글만 고치고 "수정됨"이 남는다. 남의 것은 403, 없는 것은 404', async () => {
    const { writer, haneul } = await c.team();
    const thread = await c.create(writer, '처음');
    const [root] = thread.messages;
    if (!root) {
      throw new Error('댓글이 없습니다');
    }
    expect((await c.edit(writer, thread.id, root.id, '고침')).status).toBe(
      NO_CONTENT,
    );
    expect((await c.edit(haneul, thread.id, root.id, '남')).status).toBe(
      FORBIDDEN,
    );
    expect((await c.edit(writer, thread.id, haneul.userId, 'x')).status).toBe(
      NOT_FOUND,
    );
    const [edited] = (await c.threads(writer))[0]?.messages ?? [];
    expect(edited?.body).toBe('고침');
    expect(edited?.editedAt).not.toBeNull();
  });

  it('고친 글에 새로 멘션하면 그 사람 받은함에 온다', async () => {
    const { writer, haneul } = await c.team();
    const thread = await c.create(writer, '처음');
    const [root] = thread.messages;
    await c.edit(
      writer,
      thread.id,
      root?.id ?? '',
      `${mentionToken('하늘', haneul.userId)} 봐 주세요`,
    );
    expect(await c.inbox.openCount(haneul)).toBe(1);
  });

  it('답글을 지우면 그 멘션 행만, 원댓글을 지우면 답글까지 · 대화 · 멘션 행이 모두 사라진다', async () => {
    const { writer, haneul, jieun } = await c.team();
    const thread = await c.create(
      writer,
      `${mentionToken('지은', jieun.userId)} 확인`,
    );
    const replied = await c.reply(
      haneul,
      thread.id,
      `${mentionToken('민석', writer.userId)} 답`,
    );
    const [root, reply] = replied.messages;
    if (!root || !reply) {
      throw new Error('댓글이 둘이 아닙니다');
    }
    expect(await c.inbox.openCount(writer)).toBe(1);
    expect((await c.remove(writer, thread.id, reply.id)).status).toBe(
      FORBIDDEN,
    );

    expect((await c.remove(haneul, thread.id, reply.id)).status).toBe(
      NO_CONTENT,
    );
    expect(await c.inbox.openCount(writer)).toBe(0);
    const link = await c.call(writer, `/${thread.id}`);
    expect(link.status).toBe(OK);
    expect(
      ((await link.json()) as typeof thread).messages.map(({ id }) => id),
    ).toEqual([root.id]);

    expect(await c.inbox.openCount(jieun)).toBe(1);
    expect((await c.remove(writer, thread.id, root.id)).status).toBe(
      NO_CONTENT,
    );
    expect(await c.inbox.openCount(jieun)).toBe(0);
    expect(await c.threads(writer)).toEqual([]);
    expect((await c.call(writer, `/${thread.id}`)).status).toBe(NOT_FOUND);
    expect(await c.inbox.tenant(writer).commentMessage.count()).toBe(2);
  });
});

describe('삭제와 겹친 쓰기', () => {
  it('원댓글 삭제와 답글이 동시에 와도 지운 대화가 다시 살아나지 않는다', async () => {
    const { writer, haneul } = await c.team();
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      const thread = await c.create(writer, `대화 ${round}`);
      const [root] = thread.messages;
      const [removed, replied] = await Promise.all([
        c.remove(writer, thread.id, root?.id ?? ''),
        c.call(haneul, `/${thread.id}/messages`, { body: '답글' }),
      ]);
      expect(removed.status).toBe(NO_CONTENT);
      expect([CREATED, NOT_FOUND]).toContain(replied.status);
    }
    expect(await c.threads(writer)).toEqual([]);
  });

  it('지운 댓글은 고칠 수 없다(404)', async () => {
    const { writer } = await c.team();
    const thread = await c.create(writer, '지울 글');
    const [root] = thread.messages;
    await c.remove(writer, thread.id, root?.id ?? '');
    expect(
      (await c.edit(writer, thread.id, root?.id ?? '', '고침')).status,
    ).toBe(NOT_FOUND);
  });
});

describe('해결 · 다시 열기 (AC-PE-24)', () => {
  it('해결하면 해결됨, 다시 열면 미해결로 돌아온다', async () => {
    const { writer, haneul } = await c.team();
    const thread = await c.create(writer, '확인');
    expect((await c.setStatus(haneul, thread.id, 'resolve')).status).toBe(
      NO_CONTENT,
    );
    const [resolved] = await c.threads(writer);
    expect(resolved).toMatchObject({ status: 'resolved' });
    expect(resolved?.resolvedAt).not.toBeNull();

    expect((await c.setStatus(writer, thread.id, 'reopen')).status).toBe(
      NO_CONTENT,
    );
    expect(await c.threads(writer)).toMatchObject([
      { status: 'open', resolvedAt: null },
    ]);
  });
});

describe('권한', () => {
  it('다른 팀은 목록 · 대화 · 쓰기가 모두 404', async () => {
    const { writer } = await c.team();
    const thread = await c.create(writer, '팀 안');
    const stranger = await c.fx.team();
    const foreign = { ...stranger, ws: writer.ws };
    expect((await c.call(foreign)).status).toBe(NOT_FOUND);
    expect((await c.call(foreign, `/${thread.id}`)).status).toBe(NOT_FOUND);
    expect(
      (await c.call(foreign, `/${thread.id}/messages`, { body: '남' })).status,
    ).toBe(NOT_FOUND);
    const otherDoc = await c.call(stranger, `/${thread.id}`);
    expect(otherDoc.status).toBe(NOT_FOUND);
  });
});
