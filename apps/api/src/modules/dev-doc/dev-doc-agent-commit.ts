import { HttpStatus } from '@nestjs/common';
import {
  checkDocument,
  ensureSchemaVersion,
  selectMarkdown,
} from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  DevDocKind,
  DOC_SCHEMA_VERSION,
  type DocumentContent,
  type DocumentInverseOp,
  ErrorCode,
  type FixedDevDocKind,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import {
  assertBaseRev,
  assertMarkdownRev,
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
import {
  editableMarkdown,
  writeEditedMarkdown,
} from '@/modules/dev-doc/markdown-section-range.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

const SECTION_LOCK_HINT =
  '문서가 다른 변경으로 수정되었습니다. 다시 읽은 뒤, 고칠 섹션의 sectionHash를 expectedSectionHash로 보내면 다른 섹션이 바뀌어도 수정할 수 있습니다. 너무 길어 sectionHash가 없는 섹션의 일부를 고칠 때는 잠금 값 없이 str_replace를 쓰세요. oldStr이 정확히 한 번 맞을 때만 수정돼 안전합니다.';

function markdownSnapshot(markdown: string): DocumentContent {
  return {
    meta: { schemaVersion: DOC_SCHEMA_VERSION },
    items: {},
    links: {},
    markdown,
  };
}

function throwValidationError(paths: readonly string[]): never {
  throw new AppError(
    ErrorCode.DocumentValidationFailed,
    HttpStatus.BAD_REQUEST,
    VALIDATION_ERROR,
    {
      errors: paths.map((path) => ({
        path,
        message: VALIDATION_ERROR,
      })),
    },
  );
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
  const meta: StoreMeta = {
    actor: { userId: req.userId, viaGrantId: req.viaGrantId },
    inverseOps: { version: 1, ops: [req.inverseOp] },
    onChangeCreated: (id) => {
      changeId = id;
    },
    onStored: ({ contentHash }) => {
      rev = contentHash;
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
      meta.previousContent = markdownSnapshot(selectMarkdown(doc));
      replaceMarkdown(doc, req.nextMarkdown);
    },
    meta,
  });
  if (!stored.ok) {
    throwValidationError(stored.paths);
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
  let baseRevMatched = false;
  let sections: DevDocSectionSummary[] = [];
  const meta: StoreMeta = {
    actor: { userId: req.userId, viaGrantId: req.viaGrantId },
    onChangeCreated: (id) => {
      changeId = id;
    },
    onStored: ({ contentHash }) => {
      // AI가 모르는 변경이 섞인 문서의 rev를 주면, 그 rev로 문서 전체 잠금을 통과한다(#439)
      rev = baseRevMatched ? contentHash : null;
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
      const current = editableMarkdown(doc);
      if (req.baseRev !== undefined) {
        const revBefore = revInDoc(doc, DEV_DOC_DOCUMENT_TYPE);
        if (!sectionLocked) {
          assertMarkdownRev(
            req.baseRev,
            revBefore,
            hasTargetSection(req.op) ? SECTION_LOCK_HINT : undefined,
          );
        }
        baseRevMatched = req.baseRev === revBefore;
      }
      meta.previousContent = markdownSnapshot(current);
      const { change, inverseOp, nextMarkdown } = applyMarkdownEdit(
        current,
        req.op,
      );
      sections = summarizeSections(
        nextMarkdown,
        knownRange(req.op, change, sectionLocked || req.baseRev !== undefined),
      );
      meta.inverseOps = { version: 1, ops: [inverseOp] };
      writeEditedMarkdown(doc, change);
    },
    meta,
  });
  if (!stored.ok) {
    throwValidationError(stored.paths);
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
    onStored: ({ contentHash }) => {
      rev = contentHash;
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
      if (req.baseRev !== undefined) {
        assertBaseRev(req.baseRev, revInDoc(doc, DevDocKind.enum.api_spec));
      }
      const result = mutate(doc);
      outcome = result;
      if (result.inverseOps.length > 0) {
        meta.inverseOps = { version: 1, ops: result.inverseOps };
      }
    },
    meta,
  });
  if (!stored.ok) {
    throwValidationError(stored.paths);
  }
  if (!outcome) {
    throwValidationError([]);
  }
  return {
    ...(outcome as { payload: T }).payload,
    documentId: req.documentId,
    changeId,
    rev,
  };
}
