import { addPrdRow, deletePrdRow, moveItem } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import { APP_ORIGIN } from './support/auth-app.ts';
import {
  ChangeNoticeFixture,
  LABELS,
  NOTES,
} from './support/change-notice-fixture.ts';
import {
  addFr,
  addScreen,
  linkDevDoc,
  planningDraft,
} from './support/dev-link-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import { NO_CONTENT } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

/** Y.Doc 업데이트로 읽을 수 없는 바이트 */
const UNREADABLE_STATE = new Uint8Array([255, 255, 255]);

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
  t.f.auth.app.get(InboxMailSchedule).onApplicationShutdown();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

describe('태그의 기획 변경 알림 (CD-20 ~ CD-22)', () => {
  it('태그를 달지 않은 편집은 아무에게도 가지 않는다(AC-CD-01)', async () => {
    const team = await t.team('NA');
    await t.assign(team, team.fr, team.b);
    await t.editFr(team.prd, team.fr, '한 번만 저장');
    expect(await t.planChanges(team, team.b)).toEqual([]);
    expect(await t.noticeCount(team)).toBe(0);
  });

  it('고친 FR의 개발 담당에게 노트 · FR · 승인 전이 받은함과 메일로 간다(AC-CD-03)', async () => {
    const team = await t.team('NB');
    const other = addFr(team.prd, '검색');
    await team.prd.save();
    await t.tag(team, { label: LABELS.first });
    await t.assign(team, team.fr, team.b);
    await t.assign(team, other, team.c);
    await t.editFr(team.prd, team.fr, '한 번만 저장');

    expect(await t.recipients(team, 'tag')).toEqual([team.b.id]);
    await t.tag(team, { label: LABELS.next });

    const item = await t.onlyPlanChange(team, team.b);
    expect(item).toMatchObject({
      kind: 'plan_change',
      actor: { id: team.a.id },
      resolvedAt: null,
      target: {
        documentId: team.prd.documentId,
        documentKind: 'prd',
        event: 'tag',
        fromLabel: LABELS.first,
        label: LABELS.next,
        ...NOTES,
        restoreReason: null,
        approved: false,
        items: [{ itemKey: team.fr, label: '공고 저장', kind: 'requirement' }],
        response: {
          acknowledgedAt: null,
          appliedAt: null,
          scheduleImpactNote: null,
        },
      },
    });
    expect(await t.planChanges(team, team.c)).toEqual([]);

    const mails = await t.mailsTo(team.b);
    expect(mails).toHaveLength(1);
    expect(mails[0]?.subject).toContain('새 버전 v1.1.0');
    for (const text of [
      NOTES.changeSummary,
      NOTES.changeReason,
      '공고 저장',
      '승인 전',
      `${APP_ORIGIN}/w/${t.f.ws}/p/${team.key}/planning/prd?versions=true`,
    ]) {
      expect(mails[0]?.text).toContain(text);
    }
  });

  it('첫 태그는 모든 FR의 담당에게 가고, 태그한 사람은 담당이어도 받지 않는다', async () => {
    const team = await t.team('NC');
    const other = addFr(team.prd, '검색');
    await team.prd.save();
    await t.assign(team, team.fr, team.b);
    await t.assign(team, other, team.a);
    expect(await t.recipients(team, 'tag')).toEqual([team.b.id]);
    await t.tag(team, { label: LABELS.first, notes: {} });
    expect((await t.onlyPlanChange(team, team.b)).target).toMatchObject({
      fromLabel: null,
      changeSummary: null,
    });
    expect(await t.planChanges(team, team.a)).toEqual([]);
  });

  it('정책만 고쳐도 연결된 FR의 담당과 개발 문서 폴더 담당이 1건씩 받는다(AC-CD-04)', async () => {
    const team = await t.team('ND');
    linkDevDoc(team.prd, team.fr, await t.folderDoc(team, [team.c, team.d]));
    const { draft, row } = await t.policy(team);
    t.link(team.prd, team.fr, draft, row);
    await team.prd.save();
    await t.assign(team, team.fr, team.b);
    const { documentId } = draft;
    await t.tag(team, { documentId, label: LABELS.first });
    await t.editPolicy(draft, row, '7일');

    const everyone = [team.b.id, team.c.id, team.d.id].sort();
    expect(await t.recipients(team, 'tag', { documentId })).toEqual(everyone);
    await t.tag(team, { documentId, label: LABELS.next });

    for (const person of [team.b, team.c, team.d]) {
      const items = (await t.planChanges(team, person)).filter(
        ({ target }) => target.label === LABELS.next,
      );
      expect(items).toHaveLength(1);
      expect(items[0]?.target.documentKind).toBe('policy');
      expect(items[0]?.target.items.map(({ itemKey }) => itemKey)).toEqual([
        team.fr,
      ]);
    }
    expect(await t.planChanges(team, team.a)).toEqual([]);
  });

  it('정책 문서에서 화면 안 요소로 이은 연결은 그 화면의 담당에게 간다', async () => {
    const team = await t.team('NE');
    const screens = await planningDraft(t.f, team.key, 'screens');
    const { screen, element } = addScreen(screens, '공고 목록');
    await screens.save();
    await t.assign(team, screen, team.b, screens.documentId);
    const { draft, row } = await t.policy(team);
    t.link(draft, row, screens, element);
    await draft.save();
    await t.tag(team, { documentId: draft.documentId, label: LABELS.first });
    const { target } = await t.onlyPlanChange(team, team.b);
    expect(target.items).toMatchObject([{ itemKey: screen, kind: 'screen' }]);
  });

  it('이어진 화면 설계를 읽을 수 없으면 그 화면만 빼고 미리 보기와 태그가 된다(#349 리뷰)', async () => {
    const team = await t.team('NR');
    const screens = await planningDraft(t.f, team.key, 'screens');
    const { screen, element } = addScreen(screens, '공고 목록');
    await screens.save();
    await t.assign(team, screen, team.b, screens.documentId);
    await t.assign(team, team.fr, team.c);
    const { draft, row } = await t.policy(team);
    t.link(draft, row, screens, element);
    t.link(draft, row, team.prd, team.fr);
    await draft.save();
    const { documentId } = draft;
    expect(await t.recipients(team, 'tag', { documentId })).toEqual(
      [team.b.id, team.c.id].sort(),
    );

    await t.tenant.documentContent.update({
      where: { documentId: screens.documentId },
      data: { state: UNREADABLE_STATE },
    });
    expect(await t.recipients(team, 'tag', { documentId })).toEqual([
      team.c.id,
    ]);
    await t.tag(team, { documentId, label: LABELS.first });
    await t.onlyPlanChange(team, team.c);
    expect(await t.planChanges(team, team.b)).toEqual([]);
  });

  it('여러 항목의 담당을 겹쳐 맡아도 1건이고, 휴지통 문서의 담당은 받지 않는다', async () => {
    const team = await t.team('NF');
    const other = addFr(team.prd, '검색');
    const live = await t.folderDoc(team, [team.b]);
    linkDevDoc(team.prd, team.fr, live);
    linkDevDoc(team.prd, other, live);
    const common = await t.tenant.devDoc.findFirstOrThrow({
      where: { project: { key: team.key }, branchId: null },
      select: { id: true },
    });
    const assignee = { workspaceId: t.f.workspaceId, devDocId: common.id };
    await t.tenant.devDocAssignee.createMany({
      data: [team.b, team.c].map(({ id }) => ({ ...assignee, userId: id })),
    });
    linkDevDoc(team.prd, other, common.id);
    await team.prd.save();
    await t.assign(team, team.fr, team.b);
    await t.tag(team, { label: LABELS.first });
    const { target } = await t.onlyPlanChange(team, team.b);
    expect(target.items.map(({ itemKey }) => itemKey).sort()).toEqual(
      [team.fr, other].sort(),
    );
    expect((await t.onlyPlanChange(team, team.c)).target.items).toHaveLength(1);

    await t.tenant.devDoc.update({
      where: { id: live },
      data: { deletedAt: new Date() },
    });
    await t.assign(team, team.fr, team.d);
    await t.editFr(team.prd, team.fr, '한 번만');
    expect(await t.recipients(team, 'tag')).toEqual([team.d.id]);
  });

  it('담당도 연결도 없는 FR만 고치면 아무도 받지 않고 태그는 달린다(AC-CD-13)', async () => {
    const team = await t.team('NG');
    await t.tag(team, { label: LABELS.first });
    await t.editFr(team.prd, team.fr, '한 번만 저장');
    expect(await t.recipients(team, 'tag')).toEqual([]);
    await t.tag(team, { label: LABELS.next });
    expect(await t.noticeCount(team)).toBe(0);
    expect((await t.versions(team))[0]).toMatchObject({
      label: LABELS.next,
      notices: [],
    });
  });

  it('지운 FR의 담당은 받고, 순서만 바꾼 FR · PRD 절만 고친 태그는 가지 않는다', async () => {
    const team = await t.team('NH');
    const last = addFr(team.prd, '검색');
    await team.prd.save();
    await t.assign(team, team.fr, team.b);
    await t.assign(team, last, team.c);
    await t.tag(team, { label: LABELS.first });
    moveItem(team.prd.doc, team.fr, { after: last });
    addPrdRow(team.prd.doc, 'risks');
    await team.prd.save();
    expect(await t.recipients(team, 'tag')).toEqual([]);
    deletePrdRow(team.prd.doc, last);
    await team.prd.save();
    expect(await t.recipients(team, 'tag')).toEqual([team.c.id]);
  });

  it('팀에서 빠진 사람은 받지 않는다', async () => {
    const team = await t.team('NI');
    await t.assign(team, team.fr, team.b);
    linkDevDoc(team.prd, team.fr, await t.folderDoc(team, [team.b, team.c]));
    await team.prd.save();
    const removed = await jsonRequest(
      `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/members/${team.b.id}`,
      team.a.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect(await t.recipients(team, 'tag')).toEqual([team.c.id]);
    await t.tag(team, { label: LABELS.first });
    expect(await t.noticeCount(team)).toBe(1);
  });
});
