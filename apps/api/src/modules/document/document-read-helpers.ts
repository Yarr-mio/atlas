import { HttpStatus } from '@nestjs/common';
import { checkDocument } from '@polaris/doc-model';
import { type DocumentContent, ErrorCode, PlanningKind } from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';

const UNREADABLE_DOCUMENT = '저장된 문서 내용을 읽을 수 없습니다.';
const PLANNING_ORDER: readonly PlanningKind[] = PlanningKind.options;

export interface PlanningDocReadRow {
  id: string;
  type: string;
  updatedAt: Date;
  content: {
    contentHash: string | null;
    updatedAt: Date;
    state?: Uint8Array;
  } | null;
}

export async function findPlanningDocRow(
  tenant: TenantClient,
  projectId: string,
  documentId: string,
  includeState: boolean,
): Promise<PlanningDocReadRow | null> {
  return tenant.document.findFirst({
    where: {
      id: documentId,
      projectId,
      deletedAt: null,
      type: { in: [...PLANNING_ORDER] },
    },
    select: {
      id: true,
      type: true,
      updatedAt: true,
      content: {
        select: includeState
          ? { contentHash: true, updatedAt: true, state: true }
          : { contentHash: true, updatedAt: true },
      },
    },
  });
}

export function decodePlanningState(
  state: Uint8Array,
  kind: PlanningKind,
): DocumentContent {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    const check = checkDocument(doc, kind);
    if (!check.ok) {
      throw new AppError(
        ErrorCode.ServerInternal,
        HttpStatus.INTERNAL_SERVER_ERROR,
        UNREADABLE_DOCUMENT,
      );
    }
    return check.content;
  } finally {
    doc.destroy();
  }
}
