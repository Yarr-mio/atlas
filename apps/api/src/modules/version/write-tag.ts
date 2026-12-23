import { HttpStatus } from '@nestjs/common';
import {
  type CreateVersionTagInput,
  ErrorCode,
  type PlanningKind,
  type VersionStatus,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { lockDocument } from '@/infra/prisma/index.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { savedContentHash } from '@/modules/version/saved-content.ts';
import { checkTagInput } from '@/modules/version/tag-rules.ts';
import { versionStatus } from '@/modules/version/version-status.ts';

const SAVE_PENDING =
  '아직 저장되지 않은 변경이 있습니다. 저장이 끝난 뒤 다시 시도해 주세요.';
const NOTHING_SAVED = '아직 저장된 내용이 없어 태그를 달 수 없습니다.';

export interface TagTarget {
  workspaceId: string;
  documentId: string;
  documentType: PlanningKind;
  userId: string;
  /** 열린 문서에 아직 저장하지 않은 변경이 있는지. 저장된 내용의 해시와 견준다 */
  hasPendingEdits: (savedHash: string) => boolean;
}

export interface WrittenTag {
  versionId: string;
  status: VersionStatus;
  /** 태그한 내용 */
  state: Uint8Array;
  /** 직전 현재 버전. 첫 태그면 null */
  previous: PreviousVersion | null;
}

export interface PreviousVersion {
  id: string;
  state: Uint8Array;
}

async function readSaved(tx: StoreTx, documentId: string) {
  const saved = await tx.documentContent.findUnique({
    where: { documentId },
    select: { state: true, contentHash: true },
  });
  if (!saved) {
    throw new AppError(
      ErrorCode.VersionNothingSaved,
      HttpStatus.CONFLICT,
      NOTHING_SAVED,
    );
  }
  return saved;
}

/**
 * 트랜잭션 안 태그 달기(CD-15): 문서 행을 잠가 같은 문서의 태그를 차례로 세우고, 지금 저장된 문서 전체를
 * 그 번호로 복사한 뒤 현재 버전으로 옮긴다. 저장을 기다리는 변경이 있으면 빠지므로 409로 막는다. 해시 칸이 비어 있던 저장 내용은 이때 해시를 채운다
 */
export async function writeTag(
  tx: StoreTx,
  { workspaceId, documentId, documentType, userId, hasPendingEdits }: TagTarget,
  input: CreateVersionTagInput,
): Promise<WrittenTag> {
  await lockDocument(tx, workspaceId, documentId);
  const versions = await tx.documentVersion.findMany({
    where: { documentId },
    select: { label: true },
  });
  const labels = versions.map((version) => version.label);
  const notes = checkTagInput(input, labels);
  const saved = await readSaved(tx, documentId);
  const contentHash = savedContentHash(saved, documentType);
  if (hasPendingEdits(contentHash)) {
    throw new AppError(
      ErrorCode.VersionSavePending,
      HttpStatus.CONFLICT,
      SAVE_PENDING,
    );
  }
  const { currentVersion: previous } = await tx.document.findUniqueOrThrow({
    where: { id: documentId },
    select: { currentVersion: { select: { id: true, state: true } } },
  });
  const version = await tx.documentVersion.create({
    data: {
      workspaceId,
      documentId,
      label: input.label,
      state: saved.state,
      contentHash,
      ...notes,
      createdBy: userId,
    },
    select: { id: true },
  });
  await tx.document.update({
    where: { id: documentId },
    data: { currentVersionId: version.id },
  });
  if (saved.contentHash === null) {
    await tx.documentContent.update({
      where: { documentId },
      data: { contentHash },
    });
  }
  const current = { label: input.label, contentHash, approved: false };
  return {
    versionId: version.id,
    state: saved.state,
    previous,
    status: versionStatus({
      labels: [...labels, input.label],
      current,
      contentHash,
      saved: true,
    }),
  };
}
