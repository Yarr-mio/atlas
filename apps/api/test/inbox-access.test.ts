import { SseEntity, type SseEvent } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY_MS } from '@/common/time/durations.ts';
import { InboxExpiry } from '@/modules/inbox/inbox-expiry.service.ts';
import { InboxFixture } from './support/inbox-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const NOT_FOUND = 404;
const RETENTION_DAYS = 90;

let t: InboxFixture;

beforeAll(async () => {
  t = await InboxFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

describe('받은함 권한 · 해결', () => {
  it('해결하면 미해결 수가 줄고 해결됨 탭으로 간다. 다시 해결해도 그대로다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    const [item] = (await t.list(writer)).items;
    if (!item) {
      throw new Error('받은함 항목이 없습니다');
    }
    expect((await t.resolve(writer, item.id)).status).toBe(NO_CONTENT);
    expect(await t.openCount(writer)).toBe(0);
    expect((await t.list(writer)).items).toEqual([]);
    const resolved = (await t.list(writer, 'resolved')).items;
    expect(resolved.map(({ id }) => id)).toEqual([item.id]);
    expect(resolved[0]?.resolvedAt).not.toBeNull();
    expect((await t.resolve(writer, item.id)).status).toBe(NO_CONTENT);
  });

  it('남의 행은 해결할 수 없고(404) 목록에도 없다', async () => {
    const { writer, approver, owner, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    const [item] = (await t.list(writer)).items;
    if (!item) {
      throw new Error('받은함 항목이 없습니다');
    }
    expect((await t.resolve(approver, item.id)).status).toBe(NOT_FOUND);
    expect((await t.resolve(owner, item.id)).status).toBe(NOT_FOUND);
    expect((await t.list(owner)).items).toEqual([]);
    expect(await t.openCount(writer)).toBe(1);
  });

  it('다른 팀 사람은 그 팀 받은함이 404다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    const [item] = (await t.list(writer)).items;
    const stranger = await t.fx.team();
    const foreign = { ...stranger, ws: writer.ws };
    expect((await t.inbox(foreign)).status).toBe(NOT_FOUND);
    expect((await t.inbox(foreign, '/count')).status).toBe(NOT_FOUND);
    expect((await t.resolve(foreign, item?.id ?? '')).status).toBe(NOT_FOUND);
    expect((await t.resolve(stranger, item?.id ?? '')).status).toBe(NOT_FOUND);
  });

  it('팀에서 내보내면 그 사람의 받은함 행이 지워진다', async () => {
    const { writer, approver, owner, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    expect(await t.rowsOf(writer)).toHaveLength(1);
    const removed = await jsonRequest(
      `${t.fx.auth.baseUrl}/workspaces/${owner.ws}/members/${writer.userId}`,
      owner.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect(await t.rowsOf(writer)).toEqual([]);
  });
});

describe('90일 정리 (알림 노트 2절)', () => {
  it('해결 후 90일 지난 행만 지우고 미해결은 남긴다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    await t.revoke(approver, versionId);
    await t.approve(approver, versionId);
    const now = new Date();
    const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
    const [expired, recent, open] = await t.rowsOf(writer);
    if (!expired || !recent || !open) {
      throw new Error('받은함 행이 3개가 아닙니다');
    }
    const tenant = t.tenant(writer);
    await tenant.inboxItem.updateMany({
      where: { id: expired.id },
      data: { resolvedAt: daysAgo(RETENTION_DAYS + 1) },
    });
    await tenant.inboxItem.updateMany({
      where: { id: recent.id },
      data: { resolvedAt: daysAgo(RETENTION_DAYS - 1) },
    });
    await tenant.inboxItem.updateMany({
      where: { id: open.id },
      data: { createdAt: daysAgo(RETENTION_DAYS * 2) },
    });

    const purged = await t.fx.auth.app.get(InboxExpiry).purgeExpired(now);
    expect(purged).toBe(1);
    expect((await t.rowsOf(writer)).map(({ id }) => id)).toEqual([
      open.id,
      recent.id,
    ]);
    expect(await tenant.versionApproval.count()).toBe(2);
  });
});

describe('받은함 SSE (알림 노트 4절)', () => {
  const isInbox = (event: SseEvent) =>
    event.entity === SseEntity.enum.inbox_item;
  const isApproval = (event: SseEvent) =>
    event.entity === SseEntity.enum.version_approval;

  it('행을 만들거나 해결하면 받는 사람에게만 간다', async () => {
    const { writer, approver, owner, versionId } = await t.approvalTeam();
    const writerStream = await t.connect(writer);
    const approverStream = await t.connect(approver);
    const ownerStream = await t.connect(owner);

    await t.approve(approver, versionId);
    const created = await writerStream.until(isInbox);
    expect(created.found).toMatchObject({
      id: writer.userId,
      op: 'created',
      workspaceId: writer.target.workspaceId,
    });

    const [item] = (await t.list(writer)).items;
    await t.resolve(writer, item?.id ?? '');
    const resolved = await writerStream.until(isInbox);
    expect(resolved.found).toMatchObject({ id: writer.userId, op: 'updated' });

    await t.revoke(approver, versionId);
    for (const stream of [approverStream, ownerStream]) {
      const first = await stream.until(isApproval);
      const second = await stream.until(isApproval);
      expect([...first.before, ...second.before].some(isInbox)).toBe(false);
    }
  });
});
