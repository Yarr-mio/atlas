import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InboxFixture } from './support/inbox-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const SOURCE_CHECK = /inbox_item_source_check/;

interface InboxSource {
  kind: string;
  changeNoticeId?: string;
  bugReportId?: string;
}

let t: InboxFixture;
let workspaceId: string;
let recipientId: string;
let changeNoticeId: string;
let bugReportId: string;

beforeAll(async () => {
  t = await InboxFixture.start();
  const { writer, approver, versionId } = await t.approvalTeam();
  workspaceId = writer.target.workspaceId;
  recipientId = approver.userId;
  changeNoticeId = await insertChangeNotice(versionId);
  const tenant = t.tenant(writer);
  const project = await tenant.project.findFirstOrThrow();
  const bug = await tenant.qaBugReport.create({
    data: {
      workspaceId,
      projectId: project.id,
      seq: 1,
      kind: 'bug',
      title: '동의 풀림',
      createdBy: writer.userId,
    },
  });
  bugReportId = bug.id;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

async function insertChangeNotice(versionId: string): Promise<string> {
  const id = randomUUID();
  // eslint-disable-next-line no-restricted-syntax -- DB 제약 확인용, 서비스 경로를 거치지 않음
  await t.fx.testDb.prisma.$executeRaw`
    INSERT INTO "change_notice" ("id", "workspace_id", "version_id", "event", "recipient_id", "anchor_ids")
    VALUES (${id}::uuid, ${workspaceId}::uuid, ${versionId}::uuid, 'tag', ${recipientId}::uuid, ARRAY[]::uuid[])`;
  return id;
}

/** 받은함 행 직접 저장, 저장한 행 수 반환 */
function insertInbox({
  kind,
  changeNoticeId: notice,
  bugReportId: bug,
}: InboxSource): Promise<number> {
  // eslint-disable-next-line no-restricted-syntax -- DB 제약 확인용, 서비스 경로를 거치지 않음
  return t.fx.testDb.prisma.$executeRaw`
    INSERT INTO "inbox_item" ("id", "workspace_id", "recipient_id", "kind", "change_notice_id", "bug_report_id", "updated_at")
    VALUES (${randomUUID()}::uuid, ${workspaceId}::uuid, ${recipientId}::uuid, ${kind}::"inbox_kind", ${notice ?? null}::uuid, ${bug ?? null}::uuid, now())`;
}

describe('받은함 원천 제약', () => {
  it.each(['plan_change', 'schedule_impact'])(
    '기획 변경 알림 %s을 저장한다',
    async (kind) => {
      expect(await insertInbox({ kind, changeNoticeId })).toBe(1);
    },
  );

  it.each([
    'qa_bug_assigned',
    'qa_bug_needs_repro',
    'qa_bug_reverify',
    'qa_bug_reopened',
    'qa_bug_needs_assign',
    'qa_bug_on_hold',
    'qa_bug_repro_supplied',
    'qa_bug_reassigned',
    'qa_bug_edited',
    'mention',
  ])('버그 리포트 알림 %s을 저장한다', async (kind) => {
    expect(await insertInbox({ kind, bugReportId })).toBe(1);
  });

  it('종류와 원천이 어긋나거나 원천이 하나가 아니면 거절한다', async () => {
    await expect(
      insertInbox({ kind: 'plan_change', bugReportId }),
    ).rejects.toThrow(SOURCE_CHECK);
    await expect(
      insertInbox({ kind: 'qa_bug_assigned', changeNoticeId }),
    ).rejects.toThrow(SOURCE_CHECK);
    await expect(
      insertInbox({ kind: 'plan_change', changeNoticeId, bugReportId }),
    ).rejects.toThrow(SOURCE_CHECK);
    await expect(insertInbox({ kind: 'qa_bug_assigned' })).rejects.toThrow(
      SOURCE_CHECK,
    );
    await expect(
      insertInbox({ kind: 'qa_case_completion', bugReportId }),
    ).rejects.toThrow(SOURCE_CHECK);
    await expect(
      insertInbox({ kind: 'qa_case_returned', bugReportId }),
    ).rejects.toThrow(SOURCE_CHECK);
  });
});
