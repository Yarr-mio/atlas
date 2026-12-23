import type { PlanningKind } from '@polaris/schema';
import { documentHash } from '@/modules/document/document-hash.ts';
import { documentContent } from '@/modules/version/state-content.ts';
import type { OpenDocument } from '@/modules/document/live-documents.ts';

/**
 * 저장을 기다리는 열린 문서의 내용이 저장된 내용과 다른지(태그에서 빠질 변경이 있는지).
 * 저장 차례가 없는 문서는 견주지 않는다: 불러오며 채운 칸은 저장되지 않아 내용이 달라도 기다릴 저장이 없다
 */
export function hasPendingEdits(
  open: OpenDocument | null,
  kind: PlanningKind,
  savedHash: string,
): boolean {
  if (!open?.saving) {
    return false;
  }
  const content = documentContent(open.doc, kind);
  return content !== null && documentHash(content) !== savedHash;
}
