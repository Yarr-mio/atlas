import { HttpStatus } from '@nestjs/common';
import { checkDocument } from '@polaris/doc-model';
import {
  type DocumentContent,
  type DocumentProposalOpsPayload,
  ErrorCode,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import type { StoreMeta } from '@/modules/document/document-store-steps.ts';
import type { LiveDocuments } from '@/modules/document/live-documents.ts';
import type { ResolvedPlanningDoc } from '@/modules/planning-proposal/planning-doc-helpers.ts';
import type { CreatedRefs } from '@/modules/planning-proposal/planning-ops-common.ts';
import {
  applyPlanningPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import { computeProposalTargetHashes } from '@/modules/planning-proposal/planning-target-hashes.ts';

const VALIDATION_ERROR = '문서 검증에 실패했습니다.';

/** 바로 만든 항목의 ref → id로 제안할 내용을 만든다. 제안이 그 항목을 가리킬 수 있다 */
export type ProposedPayload = (
  createdRefs: CreatedRefs,
) => DocumentProposalOpsPayload;

const NO_CREATED_REFS: CreatedRefs = new Map();

export interface StagedProposal {
  baseRev: string;
  baseAnchorHashes: Record<string, string>;
  changes: ReturnType<typeof summarizePlanningPayload>;
  payload: DocumentProposalOpsPayload;
}

type ProposedState = Omit<StagedProposal, 'baseRev'>;

export interface DirectCommitResult {
  summary: {
    opsCount: number;
    changeId: string | null;
    rev: string;
    createdIds: string[];
  };
  rev: string;
  postDirectProposal: ProposedState | null;
}

export interface StagePlanningInput {
  workDoc: Y.Doc;
  baseRev: string | null;
  directPayload: DocumentProposalOpsPayload | null;
  proposedPayload: ProposedPayload | null;
}

function validateInPlace(doc: Y.Doc, payload: DocumentProposalOpsPayload) {
  const { createdRefs } = applyPlanningPayload(doc, payload);
  const check = checkDocument(doc, payload.kind);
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
  return { content: check.content, createdRefs };
}

/** 커밋된 Y.Doc 상태를 기준으로 제안 해시와 변경 요약을 추출한다 */
function snapshotProposedState(
  doc: Y.Doc,
  payload: DocumentProposalOpsPayload,
): ProposedState {
  return {
    baseAnchorHashes: computeProposalTargetHashes(doc, payload),
    changes: summarizePlanningPayload(payload, doc),
    payload,
  };
}

/**
 * 이미 만들어 둔 임시 Y.Doc 사본 하나를 제자리에서 재사용해
 * 바로 반영분 검증 → 제안 해시/요약 추출 → 제안분 검증까지 1회 클론으로 끝낸다.
 */
export function stagePlanningClone(
  input: StagePlanningInput,
): StagedProposal | null {
  const { workDoc, baseRev, directPayload, proposedPayload } = input;
  const direct = directPayload ? validateInPlace(workDoc, directPayload) : null;
  if (!proposedPayload) {
    return null;
  }
  const payload = proposedPayload(direct?.createdRefs ?? NO_CREATED_REFS);
  const snapshot = snapshotProposedState(workDoc, payload);
  validateInPlace(workDoc, payload);
  return {
    baseRev: direct ? documentHash(direct.content) : (baseRev ?? ''),
    ...snapshot,
  };
}

export interface DirectCommitRequest {
  docInfo: ResolvedPlanningDoc;
  payload: DocumentProposalOpsPayload;
  proposedPayload: ProposedPayload | null;
  /** 열린 문서에 쓰기 직전에 부른다. 던지면 아무것도 쓰지 않는다 */
  assertWritable: (doc: Y.Doc) => void;
  actor: {
    userId: string;
    grantId: string;
    previousContent: DocumentContent | null;
  };
}

/**
 * 직접 반영분을 라이브 문서에 커밋하고, 혼합 요청이면 실제 커밋된 UUID가 담긴
 * 직후 Y.Doc 상태로 제안 내용·해시·요약을 다시 추출한다(추가 클론 0회).
 */
export async function commitDirectPlanningOps(
  live: LiveDocuments,
  req: DirectCommitRequest,
): Promise<DirectCommitResult> {
  const { docInfo, payload, proposedPayload, actor } = req;
  const out = {
    changeId: null as string | null,
    rev: '',
    createdIds: [] as string[],
    postDirectProposal: null as DirectCommitResult['postDirectProposal'],
  };
  const meta: StoreMeta = {
    actor: { userId: actor.userId, viaGrantId: actor.grantId },
    previousContent: actor.previousContent,
    onChangeCreated: (id) => (out.changeId = id),
    onStored: ({ contentHash }) => (out.rev = contentHash),
  };
  const target = {
    workspaceId: docInfo.workspaceId,
    projectId: docInfo.projectId,
    documentId: docInfo.id,
    documentType: docInfo.kind,
  };
  const stored = await live.replace({
    target,
    userId: actor.userId,
    keepUndo: true,
    write: (doc) => {
      req.assertWritable(doc);
      const applied = applyPlanningPayload(doc, payload);
      out.createdIds = applied.createdIds;
      if (applied.inverseOps.length > 0) {
        meta.inverseOps = { version: 1, ops: applied.inverseOps };
      }
      if (proposedPayload) {
        out.postDirectProposal = snapshotProposedState(
          doc,
          proposedPayload(applied.createdRefs),
        );
      }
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
  const summary = {
    opsCount: payload.ops.length,
    changeId: out.changeId,
    rev: out.rev,
    createdIds: out.createdIds,
  };
  return { summary, rev: out.rev, postDirectProposal: out.postDirectProposal };
}
