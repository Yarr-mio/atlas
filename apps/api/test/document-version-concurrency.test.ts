import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  rejected,
  type VersionTeam,
  VersionFixture,
} from './support/version-fixture.ts';

const NOTES = { changeSummary: 'FR-02 추가', changeReason: '가입 흐름 보완' };
const CREATED = 201;
const CONFLICT = 409;
const LOWER = '1.0.0';
const HIGHER = '2.0.0';

let fx: VersionFixture;

beforeAll(async () => {
  fx = await VersionFixture.start(() => true);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await fx.stop();
});

function tagRequest(owner: VersionTeam, label: string): Promise<Response> {
  return fx.call(owner, 'versions', { body: { label, ...NOTES } });
}

function versionLabels(owner: VersionTeam): Promise<{ label: string }[]> {
  return fx.testDb.db
    .tenant(owner.target.workspaceId)
    .documentVersion.findMany({
      where: { documentId: owner.target.documentId },
      select: { label: true },
    });
}

describe('동시 태그 (W09-01 · CD-13 · CD-15)', () => {
  it('같은 번호를 동시에 달면 하나만 성공하고 하나는 번호가 크지 않아 거부된다', async () => {
    const owner = await fx.team();
    await fx.save(owner);

    const responses = await Promise.all([
      tagRequest(owner, LOWER),
      tagRequest(owner, LOWER),
    ]);

    const statuses = responses.map((res) => res.status).sort();
    expect(statuses).toEqual([CREATED, CONFLICT]);
    const loser = responses.find((res) => res.status === CONFLICT);
    if (!loser) {
      throw new Error('거부된 응답이 없습니다');
    }
    expect((await rejected(loser, CONFLICT)).code).toBe(
      ErrorCode.VersionLabelNotGreater,
    );
    expect(await versionLabels(owner)).toEqual([{ label: LOWER }]);
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: LOWER,
      maxLabel: LOWER,
    });
  });

  it('다른 번호를 동시에 달면 차례로 처리되어 뒤에 처리된 쪽은 앞보다 커야 한다', async () => {
    const owner = await fx.team();
    await fx.save(owner);

    const [lower, higher] = await Promise.all([
      tagRequest(owner, LOWER),
      tagRequest(owner, HIGHER),
    ]);

    expect(higher.status).toBe(CREATED);
    const lowerTagged = lower.status === CREATED;
    if (!lowerTagged) {
      expect((await rejected(lower, CONFLICT)).code).toBe(
        ErrorCode.VersionLabelNotGreater,
      );
    }
    const labels = (await versionLabels(owner)).map(({ label }) => label);
    expect(labels.sort()).toEqual(lowerTagged ? [LOWER, HIGHER] : [HIGHER]);
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: HIGHER,
      maxLabel: HIGHER,
    });
  });
});
