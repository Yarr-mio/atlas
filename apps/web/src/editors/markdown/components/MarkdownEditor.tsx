import { markdownTextOf } from '@polaris/doc-model';
import { useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import { useCommentRanges } from '@/editors/markdown/hooks/use-comment-ranges';
import { useMarkdownView } from '@/editors/markdown/hooks/use-markdown-view';
import type { RemoteHold } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import '@/editors/markdown/components/markdown-editor.css';

export interface MarkdownEditorProps {
  /** 버전 하나의 Y.Doc(D-1: Y.Text 하나에 Markdown 원문) */
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 그 문서 연결의 원격 보류(useCollabDocument().remoteHold) */
  remoteHold: RemoteHold;
  /** 편집 칸의 접근성 이름 */
  label: string;
  /** 읽기 화면(D-9 AI용 기본) */
  readOnly?: boolean;
}

/** Markdown 개발 문서 편집기: CodeMirror 6 + 실시간 미리보기 + 공동 편집 + 본문 댓글 강조(W11-07) */
export function MarkdownEditor({
  doc,
  undoOrigin,
  remoteHold,
  label,
  readOnly = false,
}: MarkdownEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const text = useMemo(() => markdownTextOf(doc), [doc]);
  const comments = useCommentRanges(doc, text);
  useMarkdownView(
    host,
    { text, undoOrigin, remoteHold, label, readOnly },
    comments,
  );
  return <div ref={host} className="markdown-editor" />;
}
