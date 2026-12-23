import { addPrdRow } from '@polaris/doc-model';
import { ErrorCode, SseEntity } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ChangeNoticeFixture,
  LABELS,
} from './support/change-notice-fixture.ts';
import { connect, waitFor } from './support/collab-client.ts';
import { problemOf } from './support/dev-doc-fixture.ts';
import { planningDraft } from './support/dev-link-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import { BAD_REQUEST, CREATED, NOT_FOUND } from './support/qa-case-fixture.ts';
import { SseReader } from './support/sse-reader.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONFLICT = 409;
const SERVER_ERROR = 500;

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

describe('알림과 태그는 함께 남거나 함께 사라진다', () => {
  it('같은 번호를 동시에 두 번 눌러도 알림은 한 번이다', async () => {
    const team = await t.team('NJ');
    await t.assign(team, team.fr, team.b);
    const responses = await Promise.all([
      t.callTag(team, { label: LABELS.first }),
      t.callTag(team, { label: LABELS.first }),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([
      CREATED,
      CONFLICT,
    ]);
    await t.onlyPlanChange(team, team.b);
    expect(await t.noticeCount(team)).toBe(1);
  });

  it('알림을 만들지 못하면 태그도 남지 않고, 다시 누르면 태그와 알림이 한 번 생긴다', async () => {
    const team = await t.team('NK');
    await t.assign(team, team.fr, team.b);
    const failed = await t.whileInboxFails(() =>
      t.callTag(team, { label: LABELS.first }),
    );
    expect(failed.status).toBe(SERVER_ERROR);
    expect(await t.versions(team)).toEqual([]);
    expect(await t.noticeCount(team)).toBe(0);

    await t.tag(team, { label: LABELS.first });
    await t.onlyPlanChange(team, team.b);
  });

  it('앞 버전이 적힌 알림이 있어도 문서와 프로젝트를 지울 수 있고, 앞 버전만 지우면 그 칸만 빈다', async () => {
    const team = await t.team('NP');
    await t.assign(team, team.fr, team.b);
    await t.tag(team, { label: LABELS.first });
    await t.editFr(team.prd, team.fr, '한 번만 저장');
    await t.tag(team, { label: LABELS.next });
    const from = await t.versionId(team, LABELS.first);
    const linked = { where: { fromVersionId: from } };
    expect(await t.tenant.changeNotice.count(linked)).toBe(1);

    await t.tenant.documentVersion.delete({ where: { id: from } });
    expect(await t.onlyPlanChange(team, team.b)).toMatchObject({
      target: { label: LABELS.next, fromLabel: null },
    });

    await t.editFr(team.prd, team.fr, '두 번 저장');
    await t.tag(team, { label: '1.2.0' });
    await t.tenant.document.delete({ where: { id: team.prd.documentId } });
    expect(await t.planChanges(team, team.b)).toEqual([]);

    const other = await t.team('NQ');
    await t.assign(other, other.fr, other.b);
    await t.tag(other, { label: LABELS.first });
    await t.editFr(other.prd, other.fr, '한 번만 저장');
    await t.tag(other, { label: LABELS.next });
    await t.tenant.project.deleteMany({ where: { key: other.key } });
    expect(await t.noticeCount(other)).toBe(0);
  });

  it('커밋 뒤 받는 사람에게만 받은함 SSE가 간다', async () => {
    const team = await t.team('NL');
    await t.assign(team, team.fr, team.b);
    const events = async (cookie: string) =>
      new SseReader(
        await jsonRequest(
          `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/events`,
          cookie,
        ),
      );
    const [mine, others] = [
      await events(team.b.cookie),
      await events(team.c.cookie),
    ];
    try {
      await t.tag(team, { label: LABELS.first });
      await mine.until(({ entity }) => entity === SseEntity.enum.inbox_item);
      await t.editFr(team.prd, team.fr, '다음 신호');
      const { before } = await others.until(
        ({ entity }) => entity === SseEntity.enum.projection,
      );
      expect(before.map(({ entity }) => entity)).not.toContain(
        SseEntity.enum.inbox_item,
      );
    } finally {
      await Promise.all([mine.cancel(), others.cancel()]);
    }
  });

  it('열린 문서에 저장을 기다리는 변경이 있으면 409, 저장되면 달린다(#224)', async () => {
    const team = await t.team('NM');
    const client = await connect(
      t.f.auth.baseUrl,
      team.prd.documentId,
      team.a.cookie,
    );
    try {
      const status = () =>
        t.tenant.documentContent.findUniqueOrThrow({
          where: { documentId: team.prd.documentId },
          select: { contentHash: true },
        });
      const before = await status();
      addPrdRow(client.doc, 'functional');
      await waitFor(() => !client.provider.hasUnsyncedChanges);
      const pending = await problemOf(
        await t.callTag(team, { label: LABELS.first }),
        CONFLICT,
      );
      expect(pending.code).toBe(ErrorCode.VersionSavePending);
      await expect
        .poll(async () => (await status()).contentHash, { timeout: 10_000 })
        .not.toBe(before.contentHash);
      await expect
        .poll(
          async () => (await t.callTag(team, { label: LABELS.first })).status,
        )
        .toBe(CREATED);
    } finally {
      client.close();
    }
  });
});

describe('받을 사람 미리 보기 (CD-25)', () => {
  it('다른 팀은 404, 모르는 일 · 버전 없는 복원은 400, 없는 버전은 404', async () => {
    const team = await t.team('NN');
    const outsider = t.f.otherTeamMember;
    const foreign = await t.callRecipients(team, 'event=tag', outsider);
    expect(foreign.status).toBe(NOT_FOUND);
    for (const query of ['', 'event=edit', 'event=restore']) {
      expect((await t.callRecipients(team, query)).status).toBe(BAD_REQUEST);
    }
    const missing = `event=restore&versionId=${team.fr}`;
    expect((await t.callRecipients(team, missing)).status).toBe(NOT_FOUND);
  });

  it('한 번도 저장하지 않은 문서는 빈 목록이다', async () => {
    const team = await t.team('NO');
    const { documentId } = await planningDraft(t.f, team.key, 'policy');
    expect(await t.recipients(team, 'tag', { documentId })).toEqual([]);
  });
});
