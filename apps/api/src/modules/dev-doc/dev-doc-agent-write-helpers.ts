import { HttpStatus } from '@nestjs/common';
import {
  checkDocument,
  ensureSchemaVersion,
  markdownTextOf,
  selectMarkdown,
} from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  DocumentVariant,
  ErrorCode,
  type FixedDevDocKind,
  isFixedDevDocKind,
  type MarkdownVariant,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { devDocNotFound } from '@/modules/dev-doc/dev-doc-scope.ts';
import { documentHash } from '@/modules/document/document-hash.ts';

export const VALIDATION_ERROR = '문서 검증에 실패했습니다.';
const FIXED_DOC_ERROR = '고정 문서는 edit_dev_doc으로 편집할 수 없습니다.';
const REV_CONFLICT =
  '문서가 다른 변경으로 수정되었습니다. 다시 읽고 시도하세요.';
const VARIANT_NOT_FOUND = '이 문서에는 고른 본문이 없습니다.';

export function replaceMarkdown(doc: Y.Doc, next: string): void {
  const text = markdownTextOf(doc);
  const current = selectMarkdown(doc);
  if (current === next) {
    return;
  }
  const maxPrefix = Math.min(current.length, next.length);
  let prefix = 0;
  while (prefix < maxPrefix && current[prefix] === next[prefix]) {
    prefix += 1;
  }
  const maxSuffix = Math.min(current.length - prefix, next.length - prefix);
  let suffix = 0;
  while (
    suffix < maxSuffix &&
    current[current.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }
  const deleteLen = current.length - prefix - suffix;
  if (deleteLen > 0) {
    text.delete(prefix, deleteLen);
  }
  const insertText = next.slice(prefix, next.length - suffix);
  if (insertText.length > 0) {
    text.insert(prefix, insertText);
  }
}

export function currentRevOf(
  openDoc: Y.Doc | null,
  dbHash: string | null,
  dbState: Uint8Array | null,
  kind: typeof DEV_DOC_DOCUMENT_TYPE | FixedDevDocKind,
): string | null {
  if (openDoc) {
    const check = checkDocument(openDoc, kind);
    if (check.ok) {
      return documentHash(check.content);
    }
  }
  if (dbHash) {
    return dbHash;
  }
  if (!dbState) {
    return null;
  }
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, dbState);
    const check = checkDocument(doc, kind);
    return check.ok ? documentHash(check.content) : null;
  } finally {
    doc.destroy();
  }
}

export function assertBaseRev(
  expected: string | undefined,
  current: string | null,
  message: string = REV_CONFLICT,
): void {
  if (expected !== undefined && expected !== current) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      message,
      { current: { rev: current } },
    );
  }
}

export function validateClone(
  state: Uint8Array | null | undefined,
  kind: typeof DEV_DOC_DOCUMENT_TYPE | FixedDevDocKind,
  mutate: (doc: Y.Doc) => void,
): void {
  const clone = new Y.Doc({ gc: true });
  try {
    if (state) {
      Y.applyUpdate(clone, state);
    }
    ensureSchemaVersion(clone);
    mutate(clone);
    const check = checkDocument(clone, kind);
    if (!check.ok) {
      throw new AppError(
        ErrorCode.DocumentValidationFailed,
        HttpStatus.BAD_REQUEST,
        VALIDATION_ERROR,
        {
          errors: check.paths.map((path) => ({
            path,
            message: VALIDATION_ERROR,
          })),
        },
      );
    }
  } finally {
    clone.destroy();
  }
}

export async function ensureMarkdownChild(
  tenant: TenantClient,
  ref: {
    workspaceId: string;
    projectId: string;
    userId: string;
    devDocId: string;
  },
  variant: MarkdownVariant,
): Promise<{ id: string }> {
  const existing = await tenant.document.findFirst({
    where: { devDocId: ref.devDocId, variant, deletedAt: null },
    select: { id: true },
  });
  if (existing) {
    return existing;
  }
  const devDoc = await tenant.devDoc.findFirst({
    where: { id: ref.devDocId, projectId: ref.projectId, deletedAt: null },
    select: { title: true, kind: true, branchId: true },
  });
  if (!devDoc) {
    throw devDocNotFound();
  }
  if (isFixedDevDocKind(devDoc.kind) || devDoc.branchId === null) {
    throw notFoundError(VARIANT_NOT_FOUND);
  }
  return tenant.document.create({
    data: {
      workspaceId: ref.workspaceId,
      projectId: ref.projectId,
      type: DEV_DOC_DOCUMENT_TYPE,
      title: devDoc.title,
      devDocId: ref.devDocId,
      variant,
      createdBy: ref.userId,
    },
    select: { id: true },
  });
}

export function pickEditableChild<
  T extends { variant: DocumentVariant | null },
>(docs: readonly T[], requested?: MarkdownVariant): T {
  const targetVariant = requested ?? DocumentVariant.enum.agent;
  const child =
    docs.find((doc) => doc.variant === targetVariant) ??
    (requested === undefined
      ? docs.find((doc) => doc.variant === DocumentVariant.enum.human)
      : undefined);
  if (!child) {
    throw notFoundError(VARIANT_NOT_FOUND);
  }
  return child;
}

export async function loadEditableDevDoc(
  tenant: TenantClient,
  projectId: string,
  devDocId: string,
  requested?: MarkdownVariant,
) {
  const devDoc = await tenant.devDoc.findFirst({
    where: { id: devDocId, projectId, deletedAt: null },
    select: {
      id: true,
      kind: true,
      documents: {
        where: { deletedAt: null },
        select: {
          id: true,
          variant: true,
          content: {
            select: { state: true, contentHash: true, markdown: true },
          },
        },
      },
    },
  });
  if (!devDoc) {
    throw devDocNotFound();
  }
  if (isFixedDevDocKind(devDoc.kind)) {
    throw new AppError(
      ErrorCode.DevDocFixed,
      HttpStatus.BAD_REQUEST,
      FIXED_DOC_ERROR,
    );
  }
  return {
    devDocId: devDoc.id,
    child: pickEditableChild(devDoc.documents, requested),
  };
}
