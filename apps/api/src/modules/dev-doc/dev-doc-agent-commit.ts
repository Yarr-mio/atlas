import { HttpStatus } from '@nestjs/common';
import {
  checkDocument,
  ensureSchemaVersion,
  selectMarkdown,
} from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  DevDocKind,
  type DocumentInverseOp,
  ErrorCode,
  type FixedDevDocKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import {
  assertBaseRev,
  replaceMarkdown,
  VALIDATION_ERROR,
} from '@/modules/dev-doc/dev-doc-agent-write-helpers.ts';
import {
  applyMarkdownEdit,
  hasTargetSection,
  knownRange,
  locksTargetSection,
  type MarkdownEditOp,
} from '@/modules/dev-doc/markdown-edit.ts';
import {
  type DevDocSectionSummary,
  summarizeSections,
} from '@/modules/dev-doc/markdown-section-lock.ts';
import { writeMarkdownChange } from '@/modules/dev-doc/markdown-section-range.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

const SECTION_LOCK_HINT =
  '문서가 다른 변경으로 수정되었습니다. 다시 읽은 뒤, 고칠 절의 sectionHash를 expectedSectionHash로 보내면 다른 절이 바뀌어도 수정할 수 있습니다.';

function assertValid(
  doc: Y.Doc,
  kind: typeof DEV_DOC_DOCUMENT_TYPE | FixedDevDocKind,
): string {
  const check = checkDocument(doc, kind);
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
  return documentHash(check.content);
}

function revInDoc(
  doc: Y.Doc,
  kind: typeof DEV_DOC_DOCUMENT_TYPE | FixedDevDocKind,
): string | null {
  const check = checkDocument(doc, kind);
  return check.ok ? documentHash(check.content) : null;
}

export interface MarkdownCommitRequest {
  workspaceId: string;
  projectId: string;
  documentId: string;
  userId: string;
  viaGrantId: string;
  nextMarkdown: string;
  inverseOp: DocumentInverseOp;
}

export async function commitMarkdownToLive(
  live: LiveDocuments,
  req: MarkdownCommitRequest,
) {
  let changeId: string | null = null;
  let rev = '';
  const stored = await live.replace({
    target: {
      workspaceId: req.workspaceId,
      projectId: req.projectId,
      documentId: req.documentId,
      documentType: DEV_DOC_DOCUMENT_TYPE,
    },
    userId: req.userId,
    keepUndo: true,
    write: (doc) => {
      ensureSchemaVersion(doc);
      replaceMarkdown(doc, req.nextMarkdown);
      rev = assertValid(doc, DEV_DOC_DOCUMENT_TYPE);
    },
    meta: {
      actor: { userId: req.userId, viaGrantId: req.viaGrantId },
      inverseOps: { version: 1, ops: [req.inverseOp] },
      onChangeCreated: (id) => {
        changeId = id;
      },
    },
  });
  if (!stored.ok) {
    throw new AppError(
      ErrorCode.DocumentValidationFailed,
      HttpStatus.BAD_REQUEST,
      VALIDATION_ERROR,
    );
  }
  return { changeId, rev };
}

export interface MarkdownEditCommitRequest {
  workspaceId: string;
  projectId: string;
  documentId: string;
  userId: string;
  viaGrantId: string;
  baseRev?: string;
  op: MarkdownEditOp;
}

export async function commitMarkdownEditToLive(
  live: LiveDocuments,
  req: MarkdownEditCommitRequest,
) {
  let changeId: string | null = null;
  let rev: string | null = null;
  let sections: DevDocSectionSummary[] = [];
  const meta: StoreMeta = {
    actor: { userId: req.userId, viaGrantId: req.viaGrantId },
    onChangeCreated: (id) => {
      changeId = id;
    },
  };
  const stored = await live.replace({
    target: {
      workspaceId: req.workspaceId,
      projectId: req.projectId,
      documentId: req.documentId,
      documentType: DEV_DOC_DOCUMENT_TYPE,
    },
    userId: req.userId,
    keepUndo: true,
    write: (doc) => {
      ensureSchemaVersion(doc);
      const sectionLocked = locksTargetSection(req.op);
      const revBefore = revInDoc(doc, DEV_DOC_DOCUMENT_TYPE);
      if (!sectionLocked) {
        assertBaseRev(
          req.baseRev,
          revBefore,
          hasTargetSection(req.op) ? SECTION_LOCK_HINT : undefined,
        );
      }
      const { change, inverseOp, nextMarkdown } = applyMarkdownEdit(
        selectMarkdown(doc),
        req.op,
      );
      sections = summarizeSections(
        nextMarkdown,
        knownRange(req.op, change, sectionLocked || req.baseRev !== undefined),
      );
      meta.inverseOps = { version: 1, ops: [inverseOp] };
      writeMarkdownChange(doc, change);
      const revAfter = assertValid(doc, DEV_DOC_DOCUMENT_TYPE);
      // AI가 모르는 변경이 섞인 문서의 rev를 주면, 그 rev로 문서 전체 잠금을 통과한다(#439)
      rev = req.baseRev === revBefore ? revAfter : null;
    },
    meta,
  });
  if (!stored.ok) {
    throw new AppError(
      ErrorCode.DocumentValidationFailed,
      HttpStatus.BAD_REQUEST,
      VALIDATION_ERROR,
    );
  }
  return { changeId, rev, sections };
}

export interface ApiSpecCommitRequest {
  workspaceId: string;
  projectId: string;
  documentId: string;
  userId: string;
  viaGrantId: string;
  baseRev: string | undefined;
}

export async function commitApiSpecToLive<T extends object>(
  live: LiveDocuments,
  req: ApiSpecCommitRequest,
  mutate: (doc: Y.Doc) => { payload: T; inverseOps: DocumentInverseOp[] },
) {
  let outcome: { payload: T; inverseOps: DocumentInverseOp[] } | null = null;
  let changeId: string | null = null;
  let rev = '';
  const meta: StoreMeta = {
    actor: { userId: req.userId, viaGrantId: req.viaGrantId },
    onChangeCreated: (id) => {
      changeId = id;
    },
  };
  const stored = await live.replace({
    target: {
      workspaceId: req.workspaceId,
      projectId: req.projectId,
      documentId: req.documentId,
      documentType: DEV_DOC_DOCUMENT_TYPE,
      fixedKind: DevDocKind.enum.api_spec,
    },
    userId: req.userId,
    keepUndo: true,
    write: (doc) => {
      ensureSchemaVersion(doc);
      assertBaseRev(req.baseRev, revInDoc(doc, DevDocKind.enum.api_spec));
      const result = mutate(doc);
      outcome = result;
      if (result.inverseOps.length > 0) {
        meta.inverseOps = { version: 1, ops: result.inverseOps };
      }
      rev = assertValid(doc, DevDocKind.enum.api_spec);
    },
    meta,
  });
  if (!stored.ok || !outcome) {
    throw new AppError(
      ErrorCode.DocumentValidationFailed,
      HttpStatus.BAD_REQUEST,
      VALIDATION_ERROR,
    );
  }
  return {
    ...(outcome as { payload: T }).payload,
    documentId: req.documentId,
    changeId,
    rev,
  };
}
