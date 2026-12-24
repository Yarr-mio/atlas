import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { VersionJudge } from '@/modules/version/version-judge.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import { rejected, VersionFixture } from './support/version-fixture.ts';

const SUMMARY = 'FR-02 추가';
const REASON = '가입 흐름 보완';
const NOTES = { changeSummary: SUMMARY, changeReason: REASON };

/** 개발 문서 종류가 아직 없어(W11) 이 테스트가 개발 문서로 정한 문서 */
const developmentDocs = new Set<string>();
const judgeForTest: VersionJudge = ({ id }) => !developmentDocs.has(id);

let fx: VersionFixture;

beforeAll(async () => {
  fx = await VersionFixture.start(judgeForTest);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await fx.stop();
});

describe('버전 태그 (W09-01 · CD-11 ~ CD-15)', () => {
  it('태그가 없으면 표시할 버전이 없고, 첫 태그는 변경 노트 없이 달린다(AC-CD-07)', async () => {
    const owner = await fx.team();
    await fx.save(owner);
    expect(await fx.status(owner)).toEqual({
      currentLabel: null,
      changing: false,
      tagged: false,
      maxLabel: null,
      saved: true,
      currentApproved: false,
      draftChangeSummary: null,
      draftChangeReason: null,
    });

    const tagged = await fx.tag(owner, { label: '1.0.0' });
    const expected = {
      currentLabel: '1.0.0',
      changing: false,
      tagged: true,
      maxLabel: '1.0.0',
      saved: true,
      currentApproved: false,
      draftChangeSummary: null,
      draftChangeReason: null,
    };
    expect(tagged).toEqual(expected);
    expect(await fx.status(owner)).toEqual(expected);

    const [version] = await fx.testDb.db
      .tenant(owner.target.workspaceId)
      .documentVersion.findMany({
        where: { documentId: owner.target.documentId },
      });
    expect(version).toMatchObject({
      label: '1.0.0',
      changeSummary: null,
      changeReason: null,
    });
  });

  it('태그 뒤에는 변경 중이 아니고, 내용을 바꿔 저장하면 변경 중이다. 같은 내용으로 다시 저장해도 그대로다', async () => {
    const owner = await fx.team();
    await fx.save(owner);
    await fx.tag(owner, { label: '1.0.0' });
    await fx.save(owner);
    expect((await fx.status(owner)).changing).toBe(false);

    await fx.edit(owner);
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: '1.0.0',
      changing: true,
    });

    expect(await fx.tag(owner, { label: '1.1.0', ...NOTES })).toMatchObject({
      currentLabel: '1.1.0',
      changing: false,
      maxLabel: '1.1.0',
    });
  });

  it('두 번째 태그부터 변경 노트 두 칸이 모두 있어야 한다(CD-14)', async () => {
    const owner = await fx.team();
    await fx.save(owner);
    await fx.tag(owner, { label: '1.0.0' });
    await fx.edit(owner);

    const empty = await rejected(
      await fx.call(owner, 'versions', { body: { label: '1.1.0' } }),
      400,
    );
    expect(empty.code).toBe(ErrorCode.VersionNoteRequired);
    const blank = await rejected(
      await fx.call(owner, 'versions', {
        body: { label: '1.1.0', changeSummary: SUMMARY, changeReason: '   ' },
      }),
      400,
    );
    expect(blank.code).toBe(ErrorCode.VersionNoteRequired);
    expect((await fx.status(owner)).currentLabel).toBe('1.0.0');
  });

  it('가장 큰 태그보다 작거나 같은 번호는 거부한다(AC-CD-09)', async () => {
    const owner = await fx.team();
    await fx.save(owner);
    await fx.tag(owner, { label: '1.0.0' });
    await fx.edit(owner);
    await fx.tag(owner, { label: '1.1.0', ...NOTES });
    await fx.edit(owner);

    for (const label of ['1.0.5', '1.1.0', '1.1.0-beta.1']) {
      const problem = await rejected(
        await fx.call(owner, 'versions', { body: { label, ...NOTES } }),
        409,
      );
      expect(problem).toMatchObject({
        code: ErrorCode.VersionLabelNotGreater,
        detail: 'v1.1.0보다 커야 합니다',
      });
    }
    const malformed = await fx.call(owner, 'versions', {
      body: { label: 'v1.2.0', ...NOTES },
    });
    expect(malformed.status).toBe(400);
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: '1.1.0',
      maxLabel: '1.1.0',
      changing: true,
    });
  });

  it('개발 문서에는 태그를 달 수 없다', async () => {
    const owner = await fx.team();
    await fx.save(owner);
    developmentDocs.add(owner.target.documentId);
    const problem = await rejected(
      await fx.call(owner, 'versions', { body: { label: '1.0.0' } }),
      400,
    );
    expect(problem.code).toBe(ErrorCode.VersionDocumentUnsupported);
  });

  it('다른 팀 문서는 상태도 태그도 없는 문서와 같은 404다', async () => {
    const owner = await fx.team();
    const stranger = await fx.team();
    await fx.save(owner);

    const viaOwnTeam = await fx.call(stranger, 'version-status', {
      documentOf: owner,
    });
    expect(viaOwnTeam.status).toBe(404);
    const tagged = await fx.call(stranger, 'versions', {
      body: { label: '1.0.0' },
      documentOf: owner,
    });
    expect(tagged.status).toBe(404);

    const viaOtherTeam = await fx.call(
      { ...stranger, ws: owner.ws },
      'versions',
      { body: { label: '1.0.0' }, documentOf: owner },
    );
    expect(viaOtherTeam.status).toBe(404);
    expect((await fx.status(owner)).tagged).toBe(false);
  });
});
