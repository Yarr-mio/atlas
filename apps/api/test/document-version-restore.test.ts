import { addPrdRow, toDocumentJson } from '@polaris/doc-model';
import {
  AuditAction,
  CollabSignal,
  CollabSignalType,
  ErrorCode,
  RESTORE_REASON_MAX_LENGTH,
  type VersionItem,
  type VersionList,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import type { VersionJudge } from '@/modules/version/version-judge.ts';
import { connect, waitFor } from './support/collab-client.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  rejected,
  VersionFixture,
  type VersionTeam,
} from './support/version-fixture.ts';

const NOTES = { changeSummary: 'FR-02 추가', changeReason: '가입 흐름 보완' };
const LABELS = { older: '1.0.2', newer: '1.0.3' };
const REASON = '출시 범위를 v1.0.2로 되돌림';
const OK = 200;
const STORE_TIMEOUT_MS = 20_000;
const UNRESTORABLE = '이 버전은 지금 문서 구조로 복원할 수 없습니다.';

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

async function list(owner: VersionTeam): Promise<VersionItem[]> {
  const res = await fx.call(owner, 'versions');
  expect(res.status).toBe(OK);
  return ((await res.json()) as VersionList).items;
}

/** v1.0.2 · v1.0.3을 달고, 현재 v1.0.3에서 한 번 더 고쳐 저장한(변경 중) 문서 */
async function changingAfterTwoTags() {
  const owner = await fx.team();
  await fx.save(owner);
  await fx.tag(owner, { label: LABELS.older });
  await fx.edit(owner);
  await fx.tag(owner, { label: LABELS.newer, ...NOTES });
  await fx.edit(owner);
  const [newer, older] = await list(owner);
  if (!newer || !older) {
    throw new Error('버전 둘이 목록에 없습니다');
  }
  return { owner, newer, older };
}

function restore(
  caller: VersionTeam,
  versionId: string,
  body: unknown = {},
  documentOf: VersionTeam = caller,
) {
  return fx.call(caller, `versions/${versionId}/restore`, {
    body,
    documentOf,
  });
}

function tenantOf(owner: VersionTeam) {
  return fx.testDb.db.tenant(owner.target.workspaceId);
}

async function savedJson(owner: VersionTeam): Promise<unknown> {
  const row = await tenantOf(owner).documentContent.findUniqueOrThrow({
    where: { documentId: owner.target.documentId },
    select: { state: true },
  });
  return jsonOfState(row.state);
}

async function versionJson(
  owner: VersionTeam,
  versionId: string,
): Promise<unknown> {
  const row = await tenantOf(owner).documentVersion.findUniqueOrThrow({
    where: { id: versionId },
    select: { state: true },
  });
  return jsonOfState(row.state);
}

function jsonOfState(state: Uint8Array): unknown {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  return toDocumentJson(doc);
}

describe('버전 복원 (W09-04 · CD-16 ~ CD-19)', () => {
  it('복원하면 내용이 그 버전이 되고 현재 버전이 옮겨지며 태그는 그대로다(AC-CD-10)', async () => {
    const { owner, older } = await changingAfterTwoTags();
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: LABELS.newer,
      changing: true,
    });

    const res = await restore(owner, older.id, { reason: REASON });

    expect(res.status).toBe(OK);
    expect(await res.json()).toEqual({
      currentLabel: LABELS.older,
      changing: false,
      tagged: true,
      maxLabel: LABELS.newer,
      saved: true,
      currentApproved: false,
      draftChangeSummary: null,
      draftChangeReason: null,
    });
    expect(await savedJson(owner)).toEqual(await versionJson(owner, older.id));
    const items = await list(owner);
    expect(items.map(({ label, current }) => ({ label, current }))).toEqual([
      { label: LABELS.newer, current: false },
      { label: LABELS.older, current: true },
    ]);
  });

  it('복원 사유와 "v1.0.3 → v1.0.2"를 감사 로그에 남긴다', async () => {
    const { owner, older } = await changingAfterTwoTags();
    await restore(owner, older.id, { reason: REASON });

    const audit = await tenantOf(owner).auditLog.findFirstOrThrow({
      where: { action: AuditAction.VersionRestore },
    });
    expect(audit).toMatchObject({
      actorUserId: owner.userId,
      targetId: owner.target.documentId,
      targetLabel: 'PRD v1.0.3 → v1.0.2',
      metadata: {
        versionId: older.id,
        from: LABELS.newer,
        to: LABELS.older,
        reason: REASON,
      },
    });
  });

  it('열린 편집 세션에 복원 내용을 내려보내고 실행 취소 스택을 비우라고 알린다', async () => {
    const { owner, older } = await changingAfterTwoTags();
    const client = await connect(
      fx.auth.baseUrl,
      owner.target.documentId,
      owner.cookie,
    );
    try {
      const expected = await versionJson(owner, older.id);
      expect(toDocumentJson(client.doc)).not.toEqual(expected);

      expect((await restore(owner, older.id)).status).toBe(OK);

      await waitFor(
        () =>
          JSON.stringify(toDocumentJson(client.doc)) ===
          JSON.stringify(expected),
      );
      await waitFor(() =>
        client.stateless.some(
          (payload) =>
            CollabSignal.parse(JSON.parse(payload)).type ===
            CollabSignalType.enum.content_replaced,
        ),
      );
    } finally {
      client.close();
    }
  });

  it('복원한 뒤 고치면 그 버전에서 변경 중이 된다(CD-19)', async () => {
    const { owner, older } = await changingAfterTwoTags();
    await restore(owner, older.id);
    const client = await connect(
      fx.auth.baseUrl,
      owner.target.documentId,
      owner.cookie,
    );
    try {
      addPrdRow(client.doc, 'functional');
      const status = await waitFor(async () => {
        const next = await fx.status(owner);
        return next.changing ? next : null;
      }, STORE_TIMEOUT_MS);
      expect(status).toMatchObject({
        currentLabel: LABELS.older,
        maxLabel: LABELS.newer,
      });
    } finally {
      client.close();
    }
  });

  it('지금 문서 구조로 읽을 수 없는 버전은 열린 문서에 쓰기 전에 409로 막는다', async () => {
    const { owner, older } = await changingAfterTwoTags();
    await tenantOf(owner).documentVersion.update({
      where: { id: older.id },
      data: { state: new Uint8Array(Y.encodeStateAsUpdate(new Y.Doc())) },
    });
    const client = await connect(
      fx.auth.baseUrl,
      owner.target.documentId,
      owner.cookie,
    );
    try {
      const openBefore = toDocumentJson(client.doc);
      const savedBefore = await savedJson(owner);

      const problem = await rejected(await restore(owner, older.id), 409);

      expect(problem).toMatchObject({
        code: ErrorCode.VersionRestoreRejected,
        detail: UNRESTORABLE,
      });
      expect(toDocumentJson(client.doc)).toEqual(openBefore);
      expect(
        client.stateless.filter(
          (payload) =>
            CollabSignal.parse(JSON.parse(payload)).type ===
            CollabSignalType.enum.content_replaced,
        ),
      ).toEqual([]);
      expect(await savedJson(owner)).toEqual(savedBefore);
      expect(await fx.status(owner)).toMatchObject({
        currentLabel: LABELS.newer,
        changing: true,
      });
      const audits = await tenantOf(owner).auditLog.count({
        where: { action: AuditAction.VersionRestore },
      });
      expect(audits).toBe(0);
    } finally {
      client.close();
    }
  });

  it('다른 팀의 문서 · 다른 문서의 버전은 404', async () => {
    const { owner, older } = await changingAfterTwoTags();
    const other = await fx.team();
    await rejected(await restore(other, older.id, {}, owner), 404);
    await fx.save(other);
    await rejected(await restore(other, older.id), 404);
    expect(await fx.status(owner)).toMatchObject({
      currentLabel: LABELS.newer,
    });
  });

  it('개발 문서는 복원할 수 없다', async () => {
    const { owner, older } = await changingAfterTwoTags();
    developmentDocs.add(owner.target.documentId);
    const problem = await rejected(await restore(owner, older.id), 400);
    expect(problem.code).toBe(ErrorCode.VersionDocumentUnsupported);
  });

  it('사유가 너무 길거나 다른 칸이 오면 400', async () => {
    const { owner, older } = await changingAfterTwoTags();
    await rejected(
      await restore(owner, older.id, {
        reason: 'x'.repeat(RESTORE_REASON_MAX_LENGTH + 1),
      }),
      400,
    );
    await rejected(await restore(owner, older.id, { label: '9.0.0' }), 400);
  });
});
