import { InboxKind, mentionToken } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BLOCK, CommentFixture, TEXT } from './support/comment-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const NOT_FOUND = 404;
const CONFLICT = 409;
const MOVED = { position: 'CQoLDA==', end: 'DQ4PEA==' };

let c: CommentFixture;

beforeAll(async () => {
  c = await CommentFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await c.stop();
});

describe('개발 문서 댓글 (W11-07 I01)', () => {
  it('고른 글에 대화를 달고, 멘션하면 받은함 항목이 그 개발 문서를 가리킨다', async () => {
    const { writer, haneul, devDocId } = await c.devDocTeam();
    const body = `${mentionToken('하늘', haneul.userId)} 표 확인`;
    const res = await c.call(writer, '', {
      target: TEXT,
      targetLabel: 'erd-design · 현재 상태',
      body,
    });
    expect(res.status).toBe(201);
    const thread = (await res.json()) as { id: string };
    expect((await c.threads(writer))[0]).toMatchObject({
      id: thread.id,
      target: TEXT,
      targetLabel: 'erd-design · 현재 상태',
    });

    const { items } = await c.inbox.list(haneul);
    expect(items[0]).toMatchObject({
      kind: InboxKind.enum.mention,
      target: {
        type: 'comment',
        documentId: writer.target.documentId,
        documentKind: 'dev_doc',
        devDocId,
        threadId: thread.id,
        targetLabel: 'erd-design · 현재 상태',
        excerpt: '@하늘 표 확인',
        deleted: false,
      },
    });
  });

  it('문서가 휴지통에 있으면 멘션 항목은 deleted로 남고(200) 열면 해결된다. 다른 팀 항목은 그대로다', async () => {
    const ours = await c.devDocTeam();
    const planning = await c.team();
    const other = await c.devDocTeam();
    for (const { writer, haneul } of [ours, planning, other]) {
      await c.create(writer, `${mentionToken('하늘', haneul.userId)} 확인`);
    }
    for (const { writer } of [ours, planning]) {
      const { workspaceId, documentId } = writer.target;
      await c.fx.testDb.db.tenant(workspaceId).document.update({
        where: { id: documentId },
        data: { deletedAt: new Date() },
      });
    }

    for (const { haneul } of [ours, planning]) {
      const { items } = await c.inbox.list(haneul);
      expect(items).toHaveLength(1);
      expect(items[0]?.target).toMatchObject({
        type: 'comment',
        documentId: haneul.target.documentId,
        deleted: true,
      });
      const resolved = await c.inbox.resolve(haneul, items[0]!.id);
      expect(resolved.status).toBe(NO_CONTENT);
      expect((await c.inbox.list(haneul)).items).toEqual([]);
    }
    const theirs = (await c.inbox.list(other.haneul)).items;
    expect(theirs).toHaveLength(1);
    expect(theirs[0]?.target).toMatchObject({
      documentId: other.writer.target.documentId,
      deleted: false,
    });
  });

  it('글 범위 대화는 시작 · 끝을 함께 고치고, 블록 대화에 끝을 주면 409', async () => {
    const { writer } = await c.devDocTeam();
    const text = await c.create(writer, '범위', TEXT);
    const block = await c.create(writer, '블록', BLOCK);
    const moved = await c.call(writer, `/${text.id}/position`, MOVED, 'PATCH');
    expect(moved.status).toBe(NO_CONTENT);
    const noEnd = await c.call(
      writer,
      `/${text.id}/position`,
      { position: MOVED.position },
      'PATCH',
    );
    expect(noEnd.status).toBe(CONFLICT);
    const blockEnd = await c.call(
      writer,
      `/${block.id}/position`,
      MOVED,
      'PATCH',
    );
    expect(blockEnd.status).toBe(CONFLICT);
    expect(
      (await c.threads(writer)).find(({ id }) => id === text.id)?.target,
    ).toEqual({ type: 'text', ...MOVED });
  });

  it('고정 문서의 구조화 본문에는 댓글을 달거나 읽을 수 없다(404, W11-2)', async () => {
    const { writer } = await c.devDocTeam('structured');
    expect(
      (await c.call(writer, '', { target: TEXT, body: '고정' })).status,
    ).toBe(NOT_FOUND);
    expect((await c.call(writer)).status).toBe(NOT_FOUND);
  });

  it('다른 팀은 그 개발 문서의 대화를 읽거나 달 수 없고(404), 서로 섞이지 않는다', async () => {
    const { writer } = await c.devDocTeam();
    await c.create(writer, '우리 팀', TEXT);
    const other = await c.devDocTeam();
    await c.create(other.writer, '다른 팀', TEXT);

    const stranger = { ...other.writer, ws: writer.ws };
    expect((await c.call(stranger)).status).toBe(NOT_FOUND);
    const foreign = { ...other.writer, target: writer.target };
    expect((await c.call(foreign)).status).toBe(NOT_FOUND);
    expect(
      (await c.call(foreign, '', { target: TEXT, body: '끼어들기' })).status,
    ).toBe(NOT_FOUND);
    const mine = (await c.threads(writer)).flatMap(({ messages }) =>
      messages.map(({ body }) => body),
    );
    expect(mine).toEqual(['우리 팀']);
  });
});
