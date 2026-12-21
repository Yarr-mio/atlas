import {
  AuditAction,
  ErrorCode,
  isApproved,
  type VersionItem,
  type VersionList,
} from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tagsVersions } from '@/modules/version/version-judge.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  rejected,
  VersionFixture,
  type VersionTeam,
} from './support/version-fixture.ts';

const APPROVER_NAME = '하늘';
const OUTSIDER_NAME = '지은';
const REASON = 'FR-03 결제 범위가 법무 검토에서 바뀜';
const NOTES = { changeSummary: 'FR-02 추가', changeReason: '가입 흐름 보완' };
const LABELS = { first: '1.0.0', next: '1.1.0' };
const RESTORE_LABELS = { older: '1.0.2', newer: '1.0.3' };
const NO_CONTENT = 204;
const OK = 200;

let fx: VersionFixture;

beforeAll(async () => {
  fx = await VersionFixture.start(tagsVersions);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await fx.stop();
});

async function versionList(caller: VersionTeam): Promise<VersionList> {
  const res = await fx.call(caller, 'versions');
  expect(res.status).toBe(OK);
  return (await res.json()) as VersionList;
}

async function latest(caller: VersionTeam): Promise<VersionItem> {
  const [item] = (await versionList(caller)).items;
  if (!item) {
    throw new Error('버전이 없습니다');
  }
  return item;
}

function approve(
  caller: VersionTeam,
  versionId: string,
  documentOf: VersionTeam = caller,
) {
  return fx.call(caller, `versions/${versionId}/approve`, {
    method: 'POST',
    documentOf,
  });
}

function revoke(
  caller: VersionTeam,
  versionId: string,
  body: unknown,
  documentOf: VersionTeam = caller,
) {
  return fx.call(caller, `versions/${versionId}/revoke-approval`, {
    body,
    documentOf,
  });
}

function auditActions(team: VersionTeam): Promise<string[]> {
  return fx.testDb.db
    .tenant(team.target.workspaceId)
    .auditLog.findMany({
      orderBy: { createdAt: 'asc' },
      select: { action: true },
    })
    .then((rows) => rows.map(({ action }) => action));
}

/** v1.0.0을 단 문서, 승인자 E(하늘), 승인자가 아닌 owner B(지은) */
async function approvalTeam() {
  const writer = await fx.team();
  const approver = await fx.member(writer, APPROVER_NAME);
  const outsider = await fx.member(writer, OUTSIDER_NAME, 'owner');
  await fx.addApprover(writer, approver);
  await fx.save(writer);
  await fx.tag(writer, { label: LABELS.first });
  const version = await latest(writer);
  return { writer, approver, outsider, version };
}

describe('기획 문서 승인자 (CD-31 · F08)', () => {
  it('팀원 누구나 지정 · 해제하고 감사 로그에 남는다', async () => {
    const writer = await fx.team();
    const approver = await fx.member(writer, APPROVER_NAME);
    await fx.addApprover(writer, approver);
    await fx.addApprover(writer, approver);
    expect(await fx.approverList(writer)).toEqual([
      { id: approver.userId, name: APPROVER_NAME },
    ]);

    const removed = await fx.approvers(writer, approver.userId, 'DELETE');
    expect(removed.status).toBe(NO_CONTENT);
    expect(await fx.approverList(writer)).toEqual([]);
    expect(await auditActions(writer)).toEqual([
      AuditAction.PlanningApproverAdd,
      AuditAction.PlanningApproverRemove,
    ]);
  });

  it('팀원이 아닌 사람은 지정할 수 없고, 다른 팀은 승인자 목록을 볼 수 없다', async () => {
    const writer = await fx.team();
    const stranger = await fx.team();
    const problem = await rejected(
      await fx.approvers(writer, stranger.userId, 'PUT'),
      400,
    );
    expect(problem.code).toBe(ErrorCode.ProjectApproverNotMember);

    const foreign = await fx.approvers({ ...stranger, ws: writer.ws });
    expect(foreign.status).toBe(404);
    expect(await auditActions(writer)).toEqual([]);
  });
});

describe('버전 승인 · 승인 취소 (CD-32 · CD-33)', () => {
  it('승인자가 승인하면 승인됨 · 누구 · 언제가 행과 머리에 보인다(AC-CD-14)', async () => {
    const { writer, approver, outsider, version } = await approvalTeam();
    expect(version.approval).toBeNull();
    expect((await versionList(approver)).canApprove).toBe(true);
    expect((await versionList(outsider)).canApprove).toBe(false);

    expect((await approve(approver, version.id)).status).toBe(NO_CONTENT);

    const approved = await latest(writer);
    expect(isApproved(approved.approval)).toBe(true);
    expect(approved.approval).toMatchObject({
      approvedBy: { id: approver.userId, name: APPROVER_NAME },
      revokedBy: null,
    });
    expect(await fx.status(writer)).toMatchObject({ currentApproved: true });
    expect(await auditActions(writer)).toContain(AuditAction.VersionApprove);

    const twice = await rejected(await approve(approver, version.id), 409);
    expect(twice.code).toBe(ErrorCode.VersionAlreadyApproved);
  });

  it('이유 없이 취소는 막히고, 이유가 있으면 승인 전 + 취소 기록, 다시 승인할 수 있다(AC-CD-15)', async () => {
    const { writer, approver, version } = await approvalTeam();
    await approve(approver, version.id);
    for (const body of [{}, { reason: '' }, { reason: '   ' }]) {
      expect((await revoke(approver, version.id, body)).status).toBe(400);
    }
    expect(isApproved((await latest(writer)).approval)).toBe(true);

    const revoked = await revoke(approver, version.id, {
      reason: ` ${REASON} `,
    });
    expect(revoked.status).toBe(NO_CONTENT);
    const record = (await latest(writer)).approval;
    expect(isApproved(record)).toBe(false);
    expect(record).toMatchObject({
      revokedBy: { id: approver.userId, name: APPROVER_NAME },
      revokeReason: REASON,
    });
    expect(record?.revokedAt).not.toBeNull();
    expect(await fx.status(writer)).toMatchObject({ currentApproved: false });

    const again = await rejected(
      await revoke(approver, version.id, { reason: REASON }),
      409,
    );
    expect(again.code).toBe(ErrorCode.VersionNotApproved);

    expect((await approve(approver, version.id)).status).toBe(NO_CONTENT);
    expect(isApproved((await latest(writer)).approval)).toBe(true);
    expect(await auditActions(writer)).toEqual(
      expect.arrayContaining([
        AuditAction.VersionApprove,
        AuditAction.VersionApprovalRevoke,
      ]),
    );
  });

  it('승인자가 아니면 역할과 무관하게 승인 · 취소가 403이다(AC-CD-16)', async () => {
    const { writer, approver, outsider, version } = await approvalTeam();
    const denied = await rejected(await approve(outsider, version.id), 403);
    expect(denied.code).toBe(ErrorCode.AuthForbidden);
    expect((await approve(writer, version.id)).status).toBe(403);

    await approve(approver, version.id);
    const revokeDenied = await revoke(outsider, version.id, { reason: REASON });
    expect(revokeDenied.status).toBe(403);
    expect(isApproved((await latest(writer)).approval)).toBe(true);
  });

  it('승인자에서 빠지면 더는 승인할 수 없다', async () => {
    const { writer, approver, version } = await approvalTeam();
    await fx.approvers(writer, approver.userId, 'DELETE');
    expect((await approve(approver, version.id)).status).toBe(403);
    expect((await versionList(approver)).canApprove).toBe(false);
  });

  it('다른 팀은 승인 · 취소가 404이고, 없는 버전도 404다', async () => {
    const { approver, version } = await approvalTeam();
    const stranger = await fx.team();
    await fx.addApprover(stranger, stranger);
    expect((await approve(stranger, version.id, approver)).status).toBe(404);
    expect(
      (await revoke(stranger, version.id, { reason: REASON }, approver)).status,
    ).toBe(404);
    expect((await approve(stranger, version.id)).status).toBe(404);
    expect((await approve(approver, randomUUID())).status).toBe(404);
  });

  it('승인자가 아닌 팀원도 승인된 버전으로 복원하고, 머리 배지는 복원한 버전의 승인을 따른다(CD-34)', async () => {
    const writer = await fx.team();
    const approver = await fx.member(writer, APPROVER_NAME);
    await fx.addApprover(writer, approver);
    await fx.save(writer);
    await fx.tag(writer, { label: RESTORE_LABELS.older });
    await fx.edit(writer);
    await fx.tag(writer, { label: RESTORE_LABELS.newer, ...NOTES });
    const [newer, older] = (await versionList(writer)).items;
    if (!newer || !older) {
      throw new Error('버전 둘이 목록에 없습니다');
    }
    await approve(approver, older.id);

    const toOlder = await fx.call(writer, `versions/${older.id}/restore`, {
      body: {},
    });
    expect(toOlder.status).toBe(OK);
    expect(await toOlder.json()).toMatchObject({
      currentLabel: RESTORE_LABELS.older,
      currentApproved: true,
    });
    expect(await fx.status(writer)).toMatchObject({ currentApproved: true });

    const toNewer = await fx.call(writer, `versions/${newer.id}/restore`, {
      body: {},
    });
    expect(toNewer.status).toBe(OK);
    expect(await toNewer.json()).toMatchObject({
      currentLabel: RESTORE_LABELS.newer,
      currentApproved: false,
    });
    expect(await fx.status(writer)).toMatchObject({ currentApproved: false });
  });

  it('승인과 무관하게 태그 · 노트 수정이 되고 새 태그는 승인 전이다(CD-34)', async () => {
    const { writer, approver, version } = await approvalTeam();
    await approve(approver, version.id);
    await fx.edit(writer);
    const status = await fx.tag(writer, { label: LABELS.next, ...NOTES });
    expect(status).toMatchObject({
      currentLabel: LABELS.next,
      currentApproved: false,
    });
    const [next, first] = (await versionList(writer)).items;
    expect(next?.approval).toBeNull();
    expect(isApproved(first?.approval ?? null)).toBe(true);

    const edited = await fx.call(writer, `versions/${version.id}`, {
      method: 'PATCH',
      body: { changeSummary: '첫 출시', changeReason: '' },
    });
    expect(edited.status).toBe(NO_CONTENT);
  });
});
