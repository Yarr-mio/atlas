import { HttpStatus } from '@nestjs/common';
import { checkDocument } from '@polaris/doc-model';
import {
  DEV_DOC_DOCUMENT_TYPE,
  DevDocKind,
  type DocumentInverseOp,
  ErrorCode,
} from '@polaris/schema';
import * as Y from 'yjs';
import { sha256Hex } from '@/common/crypto/token.ts';
import { AppError } from '@/common/errors/app-error.ts';
import {
  assertBaseRev,
  currentRevOf,
  replaceMarkdown,
  validateClone,
  VALIDATION_ERROR,
} from '@/modules/dev-doc/dev-doc-agent-write-helpers.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';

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
  let rev = sha256Hex(req.nextMarkdown);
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
      replaceMarkdown(doc, req.nextMarkdown);
      const check = checkDocument(doc, DEV_DOC_DOCUMENT_TYPE);
      if (check.ok) {
        rev = documentHash(check.content);
      }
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

export interface ApiSpecCommitRequest {
  workspaceId: string;
  projectId: string;
  documentId: string;
  userId: string;
  viaGrantId: string;
  baseRev: string | undefined;
  dbState: Uint8Array | null;
  dbHash: string | null;
}

function prepareApiSpecCommit<T extends object>(
  live: LiveDocuments,
  req: ApiSpecCommitRequest,
  mutate: (doc: Y.Doc) => { payload: T; inverseOps: DocumentInverseOp[] },
): void {
  const openDoc = live.open(req.documentId);
  const revNow = currentRevOf(
    openDoc,
    req.dbHash,
    req.dbState,
    DevDocKind.enum.api_spec,
  );
  assertBaseRev(req.baseRev, revNow);
  validateClone(
    openDoc ? Y.encodeStateAsUpdate(openDoc) : req.dbState,
    DevDocKind.enum.api_spec,
    mutate,
  );
}

export async function commitApiSpecToLive<T extends object>(
  live: LiveDocuments,
  req: ApiSpecCommitRequest,
  mutate: (doc: Y.Doc) => { payload: T; inverseOps: DocumentInverseOp[] },
) {
  prepareApiSpecCommit(live, req, mutate);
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
      const result = mutate(doc);
      outcome = result;
      if (result.inverseOps.length > 0) {
        meta.inverseOps = { version: 1, ops: result.inverseOps };
      }
      const check = checkDocument(doc, DevDocKind.enum.api_spec);
      if (check.ok) rev = documentHash(check.content);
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
