import { HttpStatus } from '@nestjs/common';
import { checkDocument } from '@polaris/doc-model';
import { type DocumentProposalOpsPayload, ErrorCode } from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import {
  applyPlanningPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import { computeProposalTargetHashes } from '@/modules/planning-proposal/planning-target-hashes.ts';

const VALIDATION_ERROR = '문서 검증에 실패했습니다.';

export interface StagedProposal {
  baseRev: string;
  baseAnchorHashes: Record<string, string>;
  changes: ReturnType<typeof summarizePlanningPayload>;
  payload: DocumentProposalOpsPayload;
}

export interface StagePlanningInput {
  workDoc: Y.Doc;
  baseRev: string | null;
  directPayload: DocumentProposalOpsPayload | null;
  proposedPayload: DocumentProposalOpsPayload | null;
}

function validateInPlace(doc: Y.Doc, payload: DocumentProposalOpsPayload) {
  applyPlanningPayload(doc, payload);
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
  return check.content;
}

/**
 * 이미 만들어 둔 임시 Y.Doc 사본 하나를 제자리에서 재사용해
 * 바로 반영분 검증 → 제안 해시/요약 추출 → 제안분 검증까지 1회 클론으로 끝낸다.
 */
export function stagePlanningClone(
  input: StagePlanningInput,
): StagedProposal | null {
  const { workDoc, baseRev, directPayload, proposedPayload } = input;
  let proposalBaseRev = baseRev ?? '';
  if (directPayload) {
    const directContent = validateInPlace(workDoc, directPayload);
    if (proposedPayload) {
      proposalBaseRev = documentHash(directContent);
    }
  }
  if (!proposedPayload) {
    return null;
  }
  const baseAnchorHashes = computeProposalTargetHashes(
    workDoc,
    proposedPayload,
  );
  const changes = summarizePlanningPayload(proposedPayload, workDoc);
  validateInPlace(workDoc, proposedPayload);
  return {
    baseRev: proposalBaseRev,
    baseAnchorHashes,
    changes,
    payload: proposedPayload,
  };
}
