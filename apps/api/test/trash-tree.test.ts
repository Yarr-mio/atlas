import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TrashFixture } from './support/trash-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let f: TrashFixture;

beforeAll(async () => {
  f = await TrashFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await f.stop();
});

describe('parent_id 트리 (document-tree)', () => {
  it('부모를 옮기면 하위가 함께 지워지고, 복원하면 함께 돌아온다', async () => {
    const parent = await f.createDocument('부모');
    const child = await f.createDocument('자식', parent);
    const grandchild = await f.createDocument('손자', child);

    await f.move(parent);
    expect((await f.documentRow(grandchild))?.deletedAt).not.toBeNull();
    expect(await f.listedTargets()).not.toContain(child);

    await f.restore(parent);
    expect((await f.documentRow(child))?.deletedAt).toBeNull();
    expect((await f.documentRow(grandchild))?.deletedAt).toBeNull();
  });

  it('먼저 따로 지운 하위는 부모를 복원해도 휴지통에 남고, 부모가 휴지통에 있을 때 복원하면 맨 위로 간다', async () => {
    const parent = await f.createDocument('부모2');
    const child = await f.createDocument('자식2', parent);
    await f.move(child);
    await f.move(parent);

    await f.restore(parent);
    expect((await f.documentRow(child))?.deletedAt).not.toBeNull();

    await f.move(parent);
    await f.restore(child);
    expect(await f.documentRow(child)).toMatchObject({
      deletedAt: null,
      parentId: null,
    });
  });

  it('부모를 영구 삭제하면 따로 지운 하위와 그 휴지통 항목도 함께 지운다', async () => {
    const parent = await f.createDocument('부모3');
    const child = await f.createDocument('자식3', parent);
    await f.move(child);
    await f.move(parent);

    await f.purge(parent);
    expect(await f.documentRow(child)).toBeNull();
    expect(await f.listedTargets()).not.toContain(child);
  });
});

describe('링크 끊김 (W03-04 E-7)', () => {
  it('영구 삭제한 문서를 가리키던 링크는 대상이 NULL이 되고 이름은 남는다', async () => {
    const tenant = f.tenant();
    const anchor = (documentId: string, label: string) =>
      tenant.anchor.create({
        data: {
          workspaceId: f.workspaceId,
          documentId,
          itemKey: randomUUID(),
          kind: 'requirement',
          label,
          contentHash: 'hash',
        },
      });
    const source = await f.createDocument('출발 문서');
    const target = await f.createDocument('대상 문서');
    const from = await anchor(source, 'FR-01');
    const to = await anchor(target, 'FR-02');
    const link = await tenant.link.create({
      data: {
        workspaceId: f.workspaceId,
        sourceAnchorId: from.id,
        targetAnchorId: to.id,
        targetLabel: 'FR-02',
        kind: 'trace',
        origin: 'document',
        linkKey: randomUUID(),
      },
    });

    await f.move(target);
    await f.purge(target);

    expect(
      await tenant.link.findFirst({ where: { id: link.id } }),
    ).toMatchObject({ targetAnchorId: null, targetLabel: 'FR-02' });
  });
});

describe('변경 이력 (W03-05 L2)', () => {
  it('영구 삭제하면 그 문서의 document_change · 작성자 행도 FK로 함께 지워진다', async () => {
    const tenant = f.tenant();
    const id = await f.createDocument('이력 있는 문서');
    const user = await f.testDb.db.global.user.findFirstOrThrow({
      where: { name: '민석' },
    });
    const change = await tenant.documentChange.create({
      data: { workspaceId: f.workspaceId, documentId: id, summary: {} },
    });
    await tenant.documentChangeActor.create({
      data: {
        workspaceId: f.workspaceId,
        changeId: change.id,
        userId: user.id,
      },
    });

    await f.move(id);
    expect((await f.purge(id)).status).toBe(204);

    expect(await f.documentRow(id)).toBeNull();
    expect(
      await tenant.documentChange.count({ where: { documentId: id } }),
    ).toBe(0);
    expect(
      await tenant.documentChangeActor.count({
        where: { changeId: change.id },
      }),
    ).toBe(0);
  });
});
