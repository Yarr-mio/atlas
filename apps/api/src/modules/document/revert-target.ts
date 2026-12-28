import { HttpStatus } from '@nestjs/common';
import {
  type DocumentInverseOp,
  DocumentInversePayload,
  ErrorCode,
  type FixedDevDocKind,
  isFixedDevDocKind,
  type PlanningWritePolicy,
  StoredDocumentType,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import type { AgentRevertRequest } from '@/modules/document/agent-revert-policy.ts';
import { readProjectSettings } from '@/modules/project/project-settings.ts';

export const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';
export const ALREADY_REVERTED = '이미 되돌린 변경입니다.';
const CHANGE_NOT_FOUND = '되돌릴 수 있는 변경 이력을 찾을 수 없습니다.';

export interface RevertChangeParams {
  ws: string;
  projectKey: string;
  changeId: string;
  devDocId?: string;
  documentId?: string;
}

/** 되돌릴 변경과 그 문서. policy · authors는 에이전트가 되돌려도 되는지 볼 때 쓴다 */
export interface RevertTarget {
  projectId: string;
  changeId: string;
  documentId: string;
  docType: StoredDocumentType;
  fixedKind?: FixedDevDocKind;
  ops: readonly DocumentInverseOp[];
  policy: PlanningWritePolicy;
  authors: AgentRevertRequest['authors'];
}

function assertInverseExists(
  inverse: {
    revertedAt: Date | null;
    document: {
      id: string;
      projectId: string;
      devDocId: string | null;
      deletedAt: Date | null;
    };
  } | null,
  projectId: string,
  params: { devDocId?: string; documentId?: string },
): asserts inverse is NonNullable<typeof inverse> {
  const wrongScope =
    !inverse ||
    inverse.document.projectId !== projectId ||
    inverse.document.deletedAt !== null ||
    (params.devDocId !== undefined &&
      inverse.document.devDocId !== params.devDocId) ||
    (params.documentId !== undefined &&
      inverse.document.id !== params.documentId);
  if (wrongScope) {
    throw notFoundError(CHANGE_NOT_FOUND);
  }
  if (inverse.revertedAt !== null) {
    throw new AppError(
      ErrorCode.DocumentAlreadyReverted,
      HttpStatus.CONFLICT,
      ALREADY_REVERTED,
    );
  }
}

/** 되돌릴 변경을 찾는다. 다른 프로젝트 · 문서의 변경이면 404, 이미 되돌렸으면 409 */
export async function loadRevertTarget(
  tenant: TenantClient,
  params: RevertChangeParams,
): Promise<RevertTarget> {
  const project = await tenant.project.findFirst({
    where: { key: params.projectKey, deletedAt: null },
    select: { id: true, settings: true },
  });
  if (!project) {
    throw notFoundError(PROJECT_NOT_FOUND);
  }
  const inverse = await tenant.documentChangeInverse.findUnique({
    where: { changeId: params.changeId },
    select: {
      changeId: true,
      documentId: true,
      inverseOpsJson: true,
      revertedAt: true,
      change: {
        select: { actors: { select: { userId: true, viaGrantId: true } } },
      },
      document: {
        select: {
          id: true,
          type: true,
          projectId: true,
          devDocId: true,
          deletedAt: true,
          devDoc: { select: { kind: true } },
        },
      },
    },
  });
  assertInverseExists(inverse, project.id, params);
  const devKind = inverse.document.devDoc?.kind;
  return {
    projectId: project.id,
    changeId: inverse.changeId,
    documentId: inverse.documentId,
    docType: StoredDocumentType.parse(inverse.document.type),
    fixedKind: devKind && isFixedDevDocKind(devKind) ? devKind : undefined,
    ops: DocumentInversePayload.parse(inverse.inverseOpsJson).ops,
    policy: readProjectSettings(project.settings).agentPlanningWritePolicy,
    authors: inverse.change.actors,
  };
}
