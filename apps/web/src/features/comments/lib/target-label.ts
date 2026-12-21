import { commentItemLabel, commentSectionLabel } from '@polaris/doc-model';
import {
  COMMENT_TARGET_LABEL_MAX,
  type CommentTarget,
  CommentTargetType,
  type CommentThread,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { decodeBlockPosition } from '@/editors/blocks/comments';

function sectionLabel(doc: Y.Doc, position: string): string | null {
  const relative = decodeBlockPosition(position);
  return relative ? commentSectionLabel(doc, relative) : null;
}

/**
 * 댓글 대상 이름(CM-4, W10 결정 3+): 블록은 그 절 제목, FR 행은 "FR-01 · 공고 저장", 핀은 요소 이름.
 * 찾지 못하면 null. 저장 칸 길이에 맞춰 자른다. 개발 문서 글 범위는 패널이 문서 이름 · 가까운 H2로 정한다
 */
export function commentTargetLabel(
  doc: Y.Doc,
  target: CommentTarget,
): string | null {
  if (target.type === CommentTargetType.Text) {
    return null;
  }
  const label =
    target.type === CommentTargetType.Block
      ? sectionLabel(doc, target.position)
      : commentItemLabel(doc, target.itemKey);
  return label?.slice(0, COMMENT_TARGET_LABEL_MAX) ?? null;
}

/** 창 제목의 대상 이름: 지금 문서에서 읽은 이름, 없으면(지운 행 등) 대화에 저장한 이름 */
export function panelTargetLabel(
  doc: Y.Doc,
  target: CommentTarget,
  threads: readonly CommentThread[],
): string | null {
  return (
    commentTargetLabel(doc, target) ??
    threads.find(({ targetLabel }) => targetLabel)?.targetLabel ??
    null
  );
}
