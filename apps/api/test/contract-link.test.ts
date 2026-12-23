import {
  addApiField,
  deleteFixedItem,
  linkItems,
  moveFixedItem,
  setCanvasRect,
  updateApiEndpoint,
  updateApiField,
  updateErdColumn,
  updateErdTable,
} from '@polaris/doc-model';
import type { ContractDocList, LinkReviewList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import {
  ChangeNoticeFixture,
  LABELS,
} from './support/change-notice-fixture.ts';
import { savesApi, savesTable } from './support/contract-fixture.ts';
import { callProject } from './support/dev-doc-fixture.ts';
import {
  addScreen,
  type PlanningDraft,
  planningDraft,
} from './support/dev-link-fixture.ts';
import type { NoticeTeam } from './support/notice-planning-fixture.ts';
import { NO_CONTENT, NOT_FOUND, OK } from './support/qa-case-fixture.ts';
import type { SignedInUser } from './support/signed-in-user.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
  t.f.auth.app.get(InboxMailSchedule).onApplicationShutdown();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

async function contracts({ key }: NoticeTeam): Promise<ContractDocList> {
  const res = await callProject(
    t.f,
    `${key}/link-targets/contracts`,
    t.f.member.cookie,
  );
  expect(res.status).toBe(OK);
  return (await res.json()) as ContractDocList;
}

/** 고르기 목록에서 고른 것처럼 그때 해시를 넣어 잇는다 */
async function link(
  team: NoticeTeam,
  from: PlanningDraft,
  source: string,
  itemKey: string,
): Promise<void> {
  const { docs } = await contracts(team);
  for (const { documentId, items } of docs) {
    const item = items.find((candidate) => candidate.itemKey === itemKey);
    if (item) {
      linkItems(from.doc, {
        source,
        targetDocument: documentId,
        targetItem: itemKey,
        acknowledgedHash: item.contentHash,
      });
    }
  }
}

const reviewsPath = (key: string, rest: string) => `${key}/link-reviews${rest}`;

async function reviews({ key }: NoticeTeam, { documentId }: PlanningDraft) {
  const res = await callProject(
    t.f,
    reviewsPath(key, `?documentId=${documentId}`),
    t.f.member.cookie,
  );
  expect(res.status).toBe(OK);
  return ((await res.json()) as LinkReviewList).items;
}

/** 배지마다 [항목, 바뀐 것의 이름] */
const badges = async (team: NoticeTeam, draft: PlanningDraft) =>
  (await reviews(team, draft)).map(({ itemKey, reason, changed }) => {
    expect(reason).toBe('contract_changed');
    return [itemKey, changed.label];
  });

async function acknowledge(team: NoticeTeam, draft: PlanningDraft) {
  const items = await reviews(team, draft);
  const res = await callProject(
    t.f,
    reviewsPath(team.key, '/acknowledge'),
    t.f.member.cookie,
    {
      method: 'POST',
      body: { linkIds: items.flatMap(({ linkIds }) => linkIds) },
    },
  );
  expect(res.status).toBe(NO_CONTENT);
}

const own = (devDocId: string, people: readonly SignedInUser[]) =>
  t.tenant.devDocAssignee.createMany({
    data: people.map(({ id }) => ({
      workspaceId: t.f.workspaceId,
      devDocId,
      userId: id,
    })),
  });

describe('이을 엔드포인트 · 테이블 목록 (CD-8)', () => {
  it('API 명세 · ERD의 엔드포인트 · 테이블만 담당과 함께 주고, 지운 항목은 이름과 함께 deleted로 남는다', async () => {
    const team = await t.team('KA');
    const api = await savesApi(t.f, team.key);
    const erd = await savesTable(t.f, team.key);
    await own(api.draft.devDocId, [team.b]);
    deleteFixedItem(erd.draft.doc, erd.table);
    await erd.draft.save();

    const { docs } = await contracts(team);
    expect(docs).toHaveLength(2);
    expect(
      docs.find(({ devDocId }) => devDocId === api.draft.devDocId),
    ).toMatchObject({
      documentId: api.draft.documentId,
      title: 'API 명세',
      owners: [{ userId: team.b.id }],
      items: [
        {
          itemKey: api.save,
          kind: 'endpoint',
          label: 'POST /saves',
          deleted: false,
        },
      ],
    });
    expect(
      docs.find(({ devDocId }) => devDocId === erd.draft.devDocId)?.items,
    ).toMatchObject([
      {
        itemKey: erd.table,
        kind: 'erd_table',
        label: 'saved_posting',
        deleted: true,
      },
    ]);
  });

  it('다른 팀은 404', async () => {
    const team = await t.team('KB');
    const res = await callProject(
      t.f,
      `${team.key}/link-targets/contracts`,
      t.f.outsider.cookie,
    );
    expect(res.status).toBe(NOT_FOUND);
  });
});

describe('"API가 바뀜" · "테이블이 바뀜" 배지 (CD-9)', () => {
  it('응답 스키마가 바뀌면 FR에 배지, 알림은 없고, 확인함으로 사라지며 다시 저장해도 그대로다(AC-CD-19)', async () => {
    const team = await t.team('KC');
    const { draft, schema, save } = await savesApi(t.f, team.key);
    await own(draft.devDocId, [team.c]);
    await link(team, team.prd, team.fr, save);
    await team.prd.save();
    await t.assign(team, team.fr, team.b);
    expect(await badges(team, team.prd)).toEqual([]);

    addApiField(draft.doc, { parent: schema, name: 'memo' });
    await draft.save();
    expect(await badges(team, team.prd)).toEqual([[team.fr, 'POST /saves']]);
    for (const person of [team.a, team.b, team.c]) {
      expect(await t.planChanges(team, person)).toEqual([]);
    }
    expect(await t.noticeCount(team)).toBe(0);

    await acknowledge(team, team.prd);
    expect(await badges(team, team.prd)).toEqual([]);
    await t.editFr(team.prd, team.fr, '한 번만 저장');
    expect(await badges(team, team.prd)).toEqual([]);

    updateApiEndpoint(draft.doc, save, { path: '/bookmarks' });
    await draft.save();
    expect(await badges(team, team.prd)).toEqual([
      [team.fr, 'POST /bookmarks'],
    ]);
  });

  it('카드 옮기기 · 색 · 순서 · 설명만 바꾸면 배지가 없고, 컬럼이 바뀌면 화면에 뜬다', async () => {
    const team = await t.team('KD');
    const api = await savesApi(t.f, team.key);
    const erd = await savesTable(t.f, team.key);
    const screens = await planningDraft(t.f, team.key, 'screens');
    const { screen } = addScreen(screens, '공고 상세');
    await link(team, screens, screen, api.save);
    await link(team, screens, screen, erd.table);
    await screens.save();

    setCanvasRect(erd.draft.doc, erd.table, { x: 640, y: 120 });
    updateErdTable(erd.draft.doc, erd.table, {
      color: 'blue',
      comment: '저장한 공고',
    });
    updateErdColumn(erd.draft.doc, erd.id, { comment: '기본 키' });
    moveFixedItem(erd.draft.doc, erd.memo, { after: null });
    await erd.draft.save();
    updateApiEndpoint(api.draft.doc, api.save, { summary: '공고를 저장한다' });
    updateApiField(api.draft.doc, api.field, { description: '저장 id' });
    await api.draft.save();
    expect(await badges(team, screens)).toEqual([]);

    updateErdColumn(erd.draft.doc, erd.memo, { nullable: true });
    await erd.draft.save();
    expect(await badges(team, screens)).toEqual([[screen, 'saved_posting']]);

    deleteFixedItem(erd.draft.doc, erd.table);
    await erd.draft.save();
    expect(await badges(team, screens)).toEqual([]);
  });

  it('이은 뒤 기획 문서가 저장되기 전에 API가 먼저 바뀌어도 배지가 뜬다(#209)', async () => {
    const team = await t.team('KE');
    const { draft, schema, save } = await savesApi(t.f, team.key);
    await link(team, team.prd, team.fr, save);
    addApiField(draft.doc, { parent: schema, name: 'memo' });
    await draft.save();
    await team.prd.save();
    expect(await badges(team, team.prd)).toEqual([[team.fr, 'POST /saves']]);
  });
});

describe('이은 공통 문서의 담당에게 알림 (CD-21)', () => {
  it('FR에 이은 API 명세 담당 전원이 1건씩 받고, FR 옆에 POST /saves 칩이 붙는다(AC-CD-18)', async () => {
    const team = await t.team('KF');
    const { draft, save } = await savesApi(t.f, team.key);
    await own(draft.devDocId, [team.c, team.d, team.a]);
    await link(team, team.prd, team.fr, save);
    await team.prd.save();
    await t.assign(team, team.fr, team.c);
    await t.tag(team, { label: LABELS.first });
    await t.editFr(team.prd, team.fr, '한 번만 저장');

    const owners = [team.c.id, team.d.id].sort();
    expect(await t.recipients(team, 'tag')).toEqual(owners);
    await t.tag(team, { label: LABELS.next });

    for (const person of [team.c, team.d]) {
      const received = (await t.planChanges(team, person)).filter(
        ({ target }) => target.label === LABELS.next,
      );
      expect(received).toHaveLength(1);
      expect(received[0]?.target.items).toMatchObject([
        {
          itemKey: team.fr,
          contracts: [
            {
              documentId: draft.documentId,
              devDocId: draft.devDocId,
              itemKey: save,
              kind: 'endpoint',
              label: 'POST /saves',
            },
          ],
        },
      ]);
    }
    expect(await t.planChanges(team, team.a)).toEqual([]);
    const [mail] = await t.mailsTo(team.d);
    expect(mail?.text).toContain('- 요구사항 FR-01 공고 저장 · POST /saves');
  });

  it('정책을 고치면 연결된 FR에 이은 ERD의 담당도 받고, 지운 테이블의 담당은 받지 않는다', async () => {
    const team = await t.team('KG');
    const erd = await savesTable(t.f, team.key);
    const api = await savesApi(t.f, team.key);
    await own(erd.draft.devDocId, [team.c]);
    await own(api.draft.devDocId, [team.d]);
    const { draft: policy, row } = await t.policy(team);
    t.link(team.prd, team.fr, policy, row);
    await link(team, team.prd, team.fr, erd.table);
    await link(team, team.prd, team.fr, api.save);
    await team.prd.save();
    const { documentId } = policy;
    await t.tag(team, { documentId, label: LABELS.first });
    await t.editPolicy(policy, row, '7일');
    expect(await t.recipients(team, 'tag', { documentId })).toEqual(
      [team.c.id, team.d.id].sort(),
    );

    deleteFixedItem(erd.draft.doc, erd.table);
    await erd.draft.save();
    expect(await t.recipients(team, 'tag', { documentId })).toEqual([
      team.d.id,
    ]);
    expect(await t.recipients(team, 'tag')).toEqual([team.d.id]);
  });
});
