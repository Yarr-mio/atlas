import { ErrorCode, type VersionItem, type VersionList } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tagsVersions } from '@/modules/version/version-judge.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  rejected,
  USER_NAME,
  VersionFixture,
  type VersionTeam,
} from './support/version-fixture.ts';

const SUMMARY = 'FR-02 추가';
const REASON = '가입 흐름 보완';
const NOTES = { changeSummary: SUMMARY, changeReason: REASON };
const PATCH = 'PATCH';
const NO_CONTENT = 204;
const LABELS = { first: '1.0.0', beta: '1.1.0-beta.1', latest: '1.1.0' };

let fx: VersionFixture;

beforeAll(async () => {
  fx = await VersionFixture.start(tagsVersions);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await fx.stop();
});

async function list(owner: VersionTeam): Promise<VersionItem[]> {
  const res = await fx.call(owner, 'versions');
  expect(res.status).toBe(200);
  return ((await res.json()) as VersionList).items;
}

function editNote(
  caller: VersionTeam,
  versionId: string,
  body: unknown,
  documentOf: VersionTeam = caller,
) {
  return fx.call(caller, `versions/${versionId}`, {
    body,
    method: PATCH,
    documentOf,
  });
}

/** 1.0.0(노트 없음) → 1.1.0-beta.1 → 1.1.0을 단 문서와 번호 내림차순 목록 [1.1.0, beta, 1.0.0] */
async function taggedThrice() {
  const owner = await fx.team();
  await fx.save(owner);
  await fx.tag(owner, { label: LABELS.first });
  await fx.edit(owner);
  await fx.tag(owner, { label: LABELS.beta, ...NOTES });
  await fx.edit(owner);
  await fx.tag(owner, { label: LABELS.latest, ...NOTES });
  const [latest, beta, first] = await list(owner);
  if (!latest || !beta || !first) {
    throw new Error('버전 셋이 목록에 없습니다');
  }
  return { owner, latest, beta, first };
}

describe('버전 목록 · 변경 노트 수정 (W09-02 · CD-26 · CD-28)', () => {
  it('한 번도 저장되지 않은 문서는 saved: false이고 태그를 달 수 없다', async () => {
    const owner = await fx.team();
    expect(await fx.status(owner)).toMatchObject({
      saved: false,
      tagged: false,
    });
    const problem = await rejected(
      await fx.call(owner, 'versions', { body: { label: LABELS.first } }),
      409,
    );
    expect(problem.code).toBe(ErrorCode.VersionNothingSaved);
    expect(await list(owner)).toEqual([]);
  });

  it('목록은 번호 내림차순(사전 버전 포함)이고 현재 버전 · 만든 사람 · 노트를 싣는다', async () => {
    const { owner, latest, beta, first } = await taggedThrice();
    expect([latest.label, beta.label, first.label]).toEqual([
      LABELS.latest,
      LABELS.beta,
      LABELS.first,
    ]);
    expect([latest.current, beta.current, first.current]).toEqual([
      true,
      false,
      false,
    ]);
    expect(latest).toMatchObject({
      createdBy: { id: owner.userId, name: USER_NAME },
      changeSummary: SUMMARY,
      changeReason: REASON,
      noteEditedBy: null,
      noteEditedAt: null,
    });
    expect(first).toMatchObject({ changeSummary: null, changeReason: null });
  });

  it('변경 노트를 고치면 고친 사람 · 시각이 남고 번호 · 현재 버전은 그대로다', async () => {
    const { owner, latest } = await taggedThrice();
    const res = await editNote(owner, latest.id, {
      changeSummary: '  FR-02 문구 정리  ',
      changeReason: '리뷰 반영',
    });
    expect(res.status).toBe(NO_CONTENT);

    const [edited] = await list(owner);
    expect(edited).toMatchObject({
      id: latest.id,
      label: LABELS.latest,
      current: true,
      createdAt: latest.createdAt,
      changeSummary: 'FR-02 문구 정리',
      changeReason: '리뷰 반영',
      noteEditedBy: { id: owner.userId, name: USER_NAME },
    });
    expect(edited?.noteEditedAt).not.toBeNull();
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: LABELS.latest,
      changing: false,
    });
  });

  it('노트를 그대로(앞뒤 공백만 달리) 보내면 고친 기록을 남기지 않는다', async () => {
    const { owner, latest } = await taggedThrice();
    const res = await editNote(owner, latest.id, {
      changeSummary: ` ${SUMMARY} `,
      changeReason: REASON,
    });
    expect(res.status).toBe(NO_CONTENT);
    const [unchanged] = await list(owner);
    expect(unchanged).toMatchObject({ noteEditedBy: null, noteEditedAt: null });
  });

  it('첫 태그만 노트를 비울 수 있고, 그 뒤 태그는 두 칸 모두 있어야 한다', async () => {
    const { owner, latest, first } = await taggedThrice();
    const cleared = await editNote(owner, first.id, {
      changeSummary: '첫 출시 범위',
      changeReason: '',
    });
    expect(cleared.status).toBe(NO_CONTENT);

    const problem = await rejected(
      await editNote(owner, latest.id, {
        changeSummary: SUMMARY,
        changeReason: '  ',
      }),
      400,
    );
    expect(problem.code).toBe(ErrorCode.VersionNoteRequired);
  });

  it('번호 · 내용은 고칠 수 없다(AC-CD-17)', async () => {
    const { owner, latest } = await taggedThrice();
    for (const extra of [{ label: '9.0.0' }, { state: 'AAAA' }]) {
      const res = await editNote(owner, latest.id, { ...NOTES, ...extra });
      expect(res.status).toBe(400);
    }
    const [unchanged] = await list(owner);
    expect(unchanged).toMatchObject({
      label: LABELS.latest,
      noteEditedAt: null,
    });
  });

  it('다른 팀은 목록도 노트 수정도 404이고, 없는 버전도 404다', async () => {
    const { owner, latest } = await taggedThrice();
    const stranger = await fx.team();
    const listed = await fx.call(stranger, 'versions', { documentOf: owner });
    expect(listed.status).toBe(404);
    const edited = await editNote(stranger, latest.id, NOTES, owner);
    expect(edited.status).toBe(404);
    const missing = await editNote(owner, randomUUID(), NOTES);
    expect(missing.status).toBe(404);
    const strangerVersion = await editNote(stranger, latest.id, NOTES);
    expect(strangerVersion.status).toBe(404);
    expect((await list(owner))[0]?.noteEditedAt).toBeNull();
  });
});
