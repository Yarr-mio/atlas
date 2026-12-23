import { addPrdRow, checkDocument } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import { stateContent } from '@/modules/version/state-content.ts';
import {
  ChangeNoticeFixture,
  LABELS,
} from './support/change-notice-fixture.ts';
import { connect } from './support/collab-client.ts';
import type { NoticeTeam } from './support/notice-planning-fixture.ts';
import { OK } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const SERVER_ERROR = 500;
const REASON = '출시 범위 축소';

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
  t.f.auth.app.get(InboxMailSchedule).onApplicationShutdown();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** 담당 없이 v1.0.0, FR을 고쳐 v1.1.0. 그 뒤 B가 담당이 된다 */
async function twoVersions(prefix: string): Promise<NoticeTeam> {
  const team = await t.team(prefix);
  await t.tag(team, { label: LABELS.first });
  await t.editFr(team.prd, team.fr, '한 번만 저장');
  await t.tag(team, { label: LABELS.next });
  await t.assign(team, team.fr, team.b);
  return team;
}

/** 저장된 내용의 항목 · 연결과 현재 버전. 열 때 채우는 머리 · 빈 절은 견주지 않는다 */
async function savedState({ prd }: NoticeTeam) {
  const { state, document } = await t.tenant.documentContent.findUniqueOrThrow({
    where: { documentId: prd.documentId },
    select: { state: true, document: { select: { currentVersionId: true } } },
  });
  const { items, links } = stateContent(state, 'prd');
  return { items, links, ...document };
}

describe('복원의 기획 변경 알림 (CD-20)', () => {
  it('바뀐 FR의 담당에게 되돌린 번호와 사유가 가고 메일도 간다(AC-CD-10)', async () => {
    const team = await twoVersions('RA');
    const versionId = await t.versionId(team, LABELS.first);
    expect(await t.recipients(team, 'restore', { versionId })).toEqual([
      team.b.id,
    ]);
    const restored = await t.restore(team, versionId, { reason: REASON });
    expect(restored.status).toBe(OK);

    expect((await t.onlyPlanChange(team, team.b)).target).toMatchObject({
      event: 'restore',
      fromLabel: LABELS.next,
      label: LABELS.first,
      versionId,
      restoreReason: REASON,
      items: [{ itemKey: team.fr }],
    });
    const [mail] = await t.mailsTo(team.b);
    expect(mail?.subject).toContain('v1.1.0 → v1.0.0로 되돌림');
    expect(mail?.text).toContain(REASON);
    expect(
      (await t.versions(team)).find(({ id }) => id === versionId)?.notices,
    ).toEqual([{ event: 'restore', acknowledged: 0, total: 1 }]);
  });

  it('태그 뒤 고친 내용도 견주어, 열린 문서의 편집을 되돌리면 그 담당이 받는다', async () => {
    const team = await t.team('RB');
    await t.assign(team, team.fr, team.b);
    await t.tag(team, { label: LABELS.first, by: team.b });
    await t.editFr(team.prd, team.fr, '태그하지 않은 변경');
    const versionId = await t.versionId(team, LABELS.first);
    expect((await t.restore(team, versionId)).status).toBe(OK);
    expect((await t.onlyPlanChange(team, team.b)).target).toMatchObject({
      event: 'restore',
      restoreReason: null,
    });
  });

  it('동시에 두 번 복원해도 알림은 한 번이다', async () => {
    const team = await twoVersions('RC');
    const versionId = await t.versionId(team, LABELS.first);
    const responses = await Promise.all([
      t.restore(team, versionId),
      t.restore(team, versionId),
    ]);
    expect(responses.map(({ status }) => status)).toEqual([OK, OK]);
    expect(await t.noticeCount(team)).toBe(1);
  });

  it('복원 저장이 실패하면 저장된 내용 · 현재 버전 · 열린 문서가 그대로고 알림이 없다(#232)', async () => {
    const team = await twoVersions('RD');
    const versionId = await t.versionId(team, LABELS.first);
    const before = await savedState(team);
    const client = await connect(
      t.f.auth.baseUrl,
      team.prd.documentId,
      team.a.cookie,
    );
    try {
      const text = () => JSON.stringify(checkDocument(client.doc, 'prd'));
      const open = text();
      expect(open).toContain('한 번만 저장');
      const failed = await t.whileInboxFails(() => t.restore(team, versionId));
      expect(failed.status).toBe(SERVER_ERROR);
      await expect.poll(text).toBe(open);
      expect(await savedState(team)).toEqual(before);
      expect(await t.noticeCount(team)).toBe(0);

      addPrdRow(client.doc, 'functional');
      await expect
        .poll(async () => (await savedState(team)).items, {
          timeout: 10_000,
        })
        .not.toEqual(before.items);
      expect(text()).toContain('한 번만 저장');
    } finally {
      client.close();
    }
    expect((await t.restore(team, versionId)).status).toBe(OK);
    expect(await t.noticeCount(team)).toBe(1);
  });
});
