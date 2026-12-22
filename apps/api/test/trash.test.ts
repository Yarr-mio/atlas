import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TrashExpiry } from '@/modules/trash/trash-expiry.service.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';
import { TEST_KIND, TrashFixture } from './support/trash-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const DAY_MS = 86_400_000;

let f: TrashFixture;

beforeAll(async () => {
  f = await TrashFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await f.stop();
});

describe('휴지통 이동 · 복원 (S-12)', () => {
  it('옮기면 대상이 지워진 상태로 휴지통에 보이고, 복원하면 원래대로 돌아온다', async () => {
    const id = await f.createDocument('오래된 메모');

    const moved = await f.move(id);
    expect(moved.status).toBe(201);
    expect(await moved.json()).toMatchObject({
      kind: TEST_KIND,
      targetId: id,
      label: '오래된 메모',
      deletedByName: '민석',
    });
    expect((await f.documentRow(id))?.deletedAt).not.toBeNull();
    expect(await f.listedTargets()).toContain(id);
    expect((await f.listed()).canPurge).toBe(false);

    const itemId = await f.itemOf(id);
    expect((await f.restore(id)).status).toBe(204);
    expect((await f.documentRow(id))?.deletedAt).toBeNull();
    expect(await f.listedTargets()).not.toContain(id);
    expect(await f.auditActions(id)).toEqual(['trash.move', 'trash.restore']);
    expect(f.events).toContainEqual(
      expect.objectContaining({ entity: 'trash', op: 'created', id: itemId }),
    );
    expect(f.events).toContainEqual(
      expect.objectContaining({ entity: 'trash', op: 'deleted', id: itemId }),
    );
  });

  it('이미 지운 대상을 다시 옮기면 404', async () => {
    const id = await f.createDocument('두 번');
    await f.move(id);
    expect((await f.move(id)).status).toBe(404);
  });

  it('등록되지 않은 종류는 404 trash.kind_unsupported', async () => {
    // 개발 문서는 실제 대상, 이슈는 테스트 대상이 등록돼 있어 이 요청만 등록 전처럼 만든다
    vi.spyOn(f.auth.app.get(TrashTargets), 'find').mockReturnValueOnce(
      undefined,
    );
    const res = await f.call('', f.member, {
      method: 'POST',
      body: { kind: TEST_KIND, targetId: randomUUID() },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: 'trash.kind_unsupported' });
  });
});

describe('영구 삭제 (H05 · B-7)', () => {
  it('member는 403, admin이 지우면 행이 없어지고 감사 로그가 남는다', async () => {
    const id = await f.createDocument('지울 문서');
    await f.move(id);

    expect((await f.purge(id, f.member)).status).toBe(403);
    expect(await f.documentRow(id)).not.toBeNull();

    expect((await f.listed(f.admin)).canPurge).toBe(true);
    expect((await f.purge(id)).status).toBe(204);
    expect(await f.documentRow(id)).toBeNull();
    expect(await f.listedTargets()).not.toContain(id);
    expect(await f.auditActions(id)).toEqual(['trash.move', 'trash.purge']);
  });
});

describe('30일 정리', () => {
  it('31일 지난 항목만 지우고 감사 로그는 시스템(actor 없음)으로 남긴다', async () => {
    const old = await f.createDocument('31일 전');
    const recent = await f.createDocument('29일 전');
    await f.move(old);
    await f.move(recent);
    const now = new Date();
    const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
    await f.tenant().trashItem.updateMany({
      where: { targetId: old },
      data: { deletedAt: ago(31) },
    });
    await f.tenant().trashItem.updateMany({
      where: { targetId: recent },
      data: { deletedAt: ago(29) },
    });

    const purged = await f.auth.app.get(TrashExpiry).purgeExpired(now);

    expect(purged).toBe(1);
    expect(await f.documentRow(old)).toBeNull();
    expect(await f.documentRow(recent)).not.toBeNull();
    const expire = await f.tenant().auditLog.findFirst({
      where: { targetId: old, action: 'trash.expire' },
    });
    expect(expire?.actorUserId).toBeNull();
  });
});
