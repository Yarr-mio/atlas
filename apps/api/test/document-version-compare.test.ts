import { addPrdRow, setPrdCell } from '@polaris/doc-model';
import {
  AnchorKind,
  ErrorCode,
  VERSION_NOW,
  type VersionChange,
  type VersionCompare,
  type VersionItem,
  type VersionList,
} from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { VersionJudge } from '@/modules/version/version-judge.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  rejected,
  VersionFixture,
  type VersionTeam,
} from './support/version-fixture.ts';

const NOTES = { changeSummary: 'FR 수정', changeReason: '검토 반영' };
const SERVER = 'server';
const developmentDocs = new Set<string>();
const judgeForTest: VersionJudge = ({ id }) => !developmentDocs.has(id);

let fx: VersionFixture;

beforeAll(async () => {
  fx = await VersionFixture.start(judgeForTest);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await fx.stop();
});

function compare(
  caller: VersionTeam,
  from: string,
  to: string,
  documentOf: VersionTeam = caller,
) {
  const query = new URLSearchParams({ from, to });
  return fx.call(caller, `version-compare?${query.toString()}`, {
    documentOf,
  });
}

async function compared(
  owner: VersionTeam,
  from: string,
  to: string,
): Promise<VersionCompare> {
  const res = await compare(owner, from, to);
  expect(res.status).toBe(200);
  return (await res.json()) as VersionCompare;
}

async function versionIds(owner: VersionTeam): Promise<VersionItem[]> {
  const res = await fx.call(owner, 'versions');
  return ((await res.json()) as VersionList).items;
}

function setCell(
  owner: VersionTeam,
  rowId: string,
  column: 'title' | 'detail',
  value: string,
) {
  setPrdCell(owner.doc, { rowId, column }, value, SERVER);
}

function changesOf(result: VersionCompare, keys: readonly string[]) {
  return result.changes
    .filter((change) => keys.includes(change.itemKey))
    .map(({ itemKey, kind, fields }: VersionChange) => ({
      itemKey,
      kind,
      fields: fields.map(({ key, before, after }) => ({ key, before, after })),
    }));
}

/** v1.0.0(FR 하나) → FR 하나 고침 · 하나 추가 → v1.1.0 */
async function twoTags() {
  const owner = await fx.team();
  const fixed = addPrdRow(owner.doc, 'functional', SERVER);
  setCell(owner, fixed, 'title', '공고 저장');
  await fx.save(owner);
  await fx.tag(owner, { label: '1.0.0' });
  setCell(owner, fixed, 'title', '공고 보관');
  const added = addPrdRow(owner.doc, 'functional', SERVER);
  setCell(owner, added, 'title', '저장 취소');
  await fx.save(owner);
  await fx.tag(owner, { label: '1.1.0', ...NOTES });
  const [latest, first] = await versionIds(owner);
  if (!latest || !first) {
    throw new Error('버전 둘이 목록에 없습니다');
  }
  return { owner, fixed, added, latest, first };
}

describe('버전 비교 (W09-03 · C15-2 · CD-28)', () => {
  it('태그 ↔ 태그: 고친 FR은 변경(바뀐 칸 · 앞뒤 값), 새 FR은 추가', async () => {
    const { owner, fixed, added, latest, first } = await twoTags();
    const result = await compared(owner, first.id, latest.id);
    expect(result).toMatchObject({
      documentType: 'prd',
      from: { versionId: first.id, label: '1.0.0' },
      to: { versionId: latest.id, label: '1.1.0' },
    });
    expect(changesOf(result, [fixed, added])).toEqual([
      {
        itemKey: fixed,
        kind: 'updated',
        fields: [{ key: 'title', before: '공고 저장', after: '공고 보관' }],
      },
      {
        itemKey: added,
        kind: 'added',
        fields: [
          { key: 'code', before: null, after: 'FR-02' },
          { key: 'title', before: null, after: '저장 취소' },
        ],
      },
    ]);
    expect(result.changes).toHaveLength(2);
    expect(
      result.changes.every(
        (change) => change.anchorKind === AnchorKind.enum.requirement,
      ),
    ).toBe(true);
  });

  it('태그 ↔ 지금: 현재 버전 뒤 저장한 변경만 보이고, 변경이 없으면 비어 있다', async () => {
    const { owner, fixed, latest } = await twoTags();
    expect((await compared(owner, latest.id, VERSION_NOW)).changes).toEqual([]);
    setCell(owner, fixed, 'detail', '로그인 뒤 저장한다');
    await fx.save(owner);
    const result = await compared(owner, latest.id, VERSION_NOW);
    expect(result.to).toEqual({ versionId: null, label: null });
    expect(changesOf(result, [fixed])).toEqual([
      {
        itemKey: fixed,
        kind: 'updated',
        fields: [{ key: 'detail', before: null, after: '로그인 뒤 저장한다' }],
      },
    ]);
    expect(result.changes).toHaveLength(1);
  });

  it('다른 문서의 버전 id · 없는 버전 id는 404', async () => {
    const { owner } = await twoTags();
    const other = await twoTags();
    for (const versionId of [other.first.id, randomUUID()]) {
      const problem = await rejected(
        await compare(owner, versionId, VERSION_NOW),
        404,
      );
      expect(problem.code).toBe(ErrorCode.RequestNotFound);
    }
  });

  it('다른 팀은 버전을 비교할 수 없다(404)', async () => {
    const { owner, first, latest } = await twoTags();
    const stranger = await fx.team();
    const problem = await rejected(
      await compare(stranger, first.id, latest.id, owner),
      404,
    );
    expect(problem.code).toBe(ErrorCode.RequestNotFound);
  });

  it('비교 쪽 값이 버전 id나 now가 아니면 400, 기획 문서가 아니면 400', async () => {
    const owner = await fx.team();
    await fx.save(owner);
    await rejected(await compare(owner, 'latest', VERSION_NOW), 400);
    developmentDocs.add(owner.target.documentId);
    const problem = await rejected(
      await compare(owner, VERSION_NOW, VERSION_NOW),
      400,
    );
    expect(problem.code).toBe(ErrorCode.VersionDocumentUnsupported);
  });
});
