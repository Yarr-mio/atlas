import { ensureSchemaVersion } from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  type DocumentInverseOp,
  DocumentVariant,
  type FixedDevDocKind,
  type ProjectParam,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  revInDoc,
  throwValidationError,
} from '@/modules/dev-doc/dev-doc-agent-commit.ts';
import {
  assertBaseRev,
  assertReadRev,
} from '@/modules/dev-doc/dev-doc-agent-write-helpers.ts';
import type { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { fillFixedDevDocs } from '@/modules/dev-doc/fixed-dev-docs.ts';
import type { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

export interface FixedDocWriteDeps {
  scope: DevDocScope;
  live: LiveDocuments;
  mutex: DocWriteMutex;
}

export interface FixedDocWriteRequest {
  userId: string;
  params: ProjectParam;
  kind: FixedDevDocKind;
  baseRev: string | undefined;
  viaGrantId: string;
}

export interface FixedDocMutation<T> {
  payload: T;
  inverseOps: readonly DocumentInverseOp[];
}

type Mutate<T> = (doc: Y.Doc) => FixedDocMutation<T>;

/** API 명세만 충돌 응답에 지금 rev를 담는다. 나머지는 read_dev_doc으로 다시 읽어야 새 rev를 얻는다 */
const ASSERT_REV: Readonly<
  Record<FixedDevDocKind, (expected: string, current: string | null) => void>
> = {
  api_spec: assertBaseRev,
  erd: assertReadRev,
  architecture: assertReadRev,
  environment: assertReadRev,
};

/** 공통 고정 문서의 구조화 본문. 아직 없으면 빈 문서를 먼저 만든다 */
async function resolveTarget(
  scope: DevDocScope,
  { userId, params, kind }: FixedDocWriteRequest,
) {
  const { actor, project, tenant } = await scope.resolve(
    userId,
    params,
    'document.edit',
  );
  await fillFixedDevDocs(tenant, {
    workspaceId: actor.workspaceId,
    projectId: project.id,
  });
  const { id: documentId } = await tenant.document.findFirstOrThrow({
    where: {
      projectId: project.id,
      deletedAt: null,
      variant: DocumentVariant.enum.structured,
      devDoc: { kind },
    },
    select: { id: true },
  });
  return {
    actor,
    target: {
      workspaceId: actor.workspaceId,
      projectId: project.id,
      documentId,
      documentType: DEV_DOC_DOCUMENT_TYPE,
      fixedKind: kind,
    } as const,
  };
}

/** 고정 문서에 에이전트 변경을 쓰고 역연산과 함께 저장한다(문서별 직렬화 · baseRev 잠금) */
export async function commitFixedDoc<T extends object>(
  { scope, live, mutex }: FixedDocWriteDeps,
  req: FixedDocWriteRequest,
  mutate: Mutate<T>,
) {
  const { actor, target } = await resolveTarget(scope, req);
  return mutex.run(target.documentId, async () => {
    let payload: T | null = null;
    let changeId: string | null = null;
    let rev = '';
    const meta: StoreMeta = {
      actor: { userId: actor.userId, viaGrantId: req.viaGrantId },
      onChangeCreated: (id) => {
        changeId = id;
      },
      onStored: ({ contentHash }) => {
        rev = contentHash;
      },
    };
    const stored = await live.replace({
      target,
      userId: actor.userId,
      keepUndo: true,
      write: (doc) => {
        ensureSchemaVersion(doc);
        if (req.baseRev !== undefined) {
          ASSERT_REV[req.kind](req.baseRev, revInDoc(doc, req.kind));
        }
        const result = mutate(doc);
        payload = result.payload;
        if (result.inverseOps.length > 0) {
          meta.inverseOps = { version: 1, ops: [...result.inverseOps] };
        }
      },
      meta,
    });
    if (!stored.ok) {
      throwValidationError(stored.paths);
    }
    if (!payload) {
      throwValidationError([]);
    }
    return {
      ...(payload as T),
      documentId: target.documentId,
      changeId,
      rev,
    };
  });
}
