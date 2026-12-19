import {
  compareVersionLabels,
  type UpdateVersionNoteInput,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { checkNotes } from '@/modules/version/tag-rules.ts';

const VERSION_NOT_FOUND = '버전을 찾을 수 없습니다.';

export interface NoteTarget {
  documentId: string;
  versionId: string;
  userId: string;
}

/**
 * 트랜잭션 안 변경 노트 수정(CD-26): 노트 두 칸과 고친 사람 · 시각만 쓴다. 번호 · 내용은 건드리지 않는다.
 * 첫 태그(가장 작은 번호)만 노트를 비울 수 있다(CD-14). 노트가 그대로면 쓰지 않고 false를 돌려준다
 */
export async function writeNote(
  tx: StoreTx,
  { documentId, versionId, userId }: NoteTarget,
  input: UpdateVersionNoteInput,
): Promise<boolean> {
  const versions = await tx.documentVersion.findMany({
    where: { documentId },
    select: { id: true, label: true, changeSummary: true, changeReason: true },
  });
  const version = versions.find(({ id }) => id === versionId);
  if (!version) {
    throw notFoundError(VERSION_NOT_FOUND);
  }
  const firstTag = versions.every(
    ({ label }) => compareVersionLabels(label, version.label) >= 0,
  );
  const notes = checkNotes(input, firstTag);
  if (
    notes.changeSummary === version.changeSummary &&
    notes.changeReason === version.changeReason
  ) {
    return false;
  }
  await tx.documentVersion.update({
    where: { id: versionId },
    data: { ...notes, noteEditedBy: userId, noteEditedAt: new Date() },
  });
  return true;
}
