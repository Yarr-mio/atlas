import { InboxKind } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deliverInbox, InboxRepeat } from '@/modules/inbox/inbox-delivery.ts';
import { APPROVER_NAME, InboxFixture, LABEL } from './support/inbox-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const CONFLICT = 409;

let t: InboxFixture;

beforeAll(async () => {
  t = await InboxFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

describe('승인 알림 (CD-35)', () => {
  it('승인하면 태그한 사람에게 행 1개, 승인한 본인에게는 없다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    expect((await t.approve(approver, versionId)).status).toBe(NO_CONTENT);

    const { items } = await t.list(writer);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: InboxKind.enum.version_approved,
      actor: { id: approver.userId, name: APPROVER_NAME },
      target: {
        type: 'version',
        projectKey: 'VER',
        documentId: writer.target.documentId,
        documentKind: 'prd',
        label: LABEL,
      },
      resolvedAt: null,
    });
    expect(await t.openCount(writer)).toBe(1);
    expect(await t.openCount(approver)).toBe(0);
    expect((await t.list(approver)).items).toEqual([]);
  });

  it('승인 취소도 태그한 사람에게 행 1개를 더한다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    expect((await t.revoke(approver, versionId)).status).toBe(NO_CONTENT);

    const kinds = (await t.list(writer)).items.map(({ kind }) => kind);
    expect(kinds).toEqual([
      InboxKind.enum.version_approval_revoked,
      InboxKind.enum.version_approved,
    ]);
    expect(await t.openCount(approver)).toBe(0);
  });

  it('두 번째 승인이 409로 롤백되면 받은함 행도 늘지 않는다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    expect((await t.approve(approver, versionId)).status).toBe(CONFLICT);
    expect(await t.rowsOf(writer)).toHaveLength(1);
    expect(await t.tenant(writer).versionApproval.count()).toBe(1);
  });

  it('태그한 사람이 직접 승인하면 행이 없다', async () => {
    const { writer, versionId } = await t.approvalTeam();
    await t.fx.addApprover(writer, writer);
    expect((await t.approve(writer, versionId)).status).toBe(NO_CONTENT);
    expect(await t.rowsOf(writer)).toEqual([]);
  });

  it('같은 일 두 번은 행 1개, Reopen이면 해결된 행을 미해결로 되돌린다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    await t.approve(approver, versionId);
    const [row] = await t.rowsOf(writer);
    if (!row?.versionApprovalId) {
      throw new Error('받은함 행이 없습니다');
    }
    const tenant = t.tenant(writer);
    const notice = {
      workspaceId: writer.target.workspaceId,
      kind: InboxKind.enum.version_approved,
      sourceId: row.versionApprovalId,
      actorId: approver.userId,
      candidateIds: [writer.userId, writer.userId, approver.userId],
    };
    await expect(
      tenant.$transaction((tx) => deliverInbox(tx, notice)),
    ).resolves.toEqual([]);
    expect(await t.rowsOf(writer)).toHaveLength(1);

    expect((await t.resolve(writer, row.id)).status).toBe(NO_CONTENT);
    await expect(
      tenant.$transaction((tx) =>
        deliverInbox(tx, { ...notice, repeat: InboxRepeat.Reopen }),
      ),
    ).resolves.toEqual([writer.userId]);
    const rows = await t.rowsOf(writer);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.resolvedAt).toBeNull();
  });

  it('팀원이 아닌 후보에게는 만들지 않는다', async () => {
    const { writer, approver, versionId } = await t.approvalTeam();
    const stranger = await t.fx.team();
    await t.approve(approver, versionId);
    const [row] = await t.rowsOf(writer);
    const tenant = t.tenant(writer);
    await expect(
      tenant.$transaction((tx) =>
        deliverInbox(tx, {
          workspaceId: writer.target.workspaceId,
          kind: InboxKind.enum.version_approved,
          sourceId: row?.versionApprovalId ?? '',
          actorId: approver.userId,
          candidateIds: [stranger.userId],
        }),
      ),
    ).resolves.toEqual([]);
  });
});

describe('kind ↔ 원천 칸 CHECK', () => {
  it('원천 칸이 빈 행은 DB가 막는다', async () => {
    const { writer } = await t.approvalTeam();
    await expect(
      t.tenant(writer).inboxItem.create({
        data: {
          workspaceId: writer.target.workspaceId,
          recipientId: writer.userId,
          kind: InboxKind.enum.version_approved,
        },
      }),
    ).rejects.toThrow(/inbox_item_source_check/);
  });
});
