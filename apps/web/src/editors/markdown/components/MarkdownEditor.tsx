import { markdownTextOf } from '@polaris/doc-model';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useEffect, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import { useCommentRanges } from '@/editors/markdown/hooks/use-comment-ranges';
import { useMarkdownView } from '@/editors/markdown/hooks/use-markdown-view';
import {
  type WikilinkSource,
  WikilinkSourceBox,
} from '@/editors/markdown/wikilinks';
import type { RemoteHold } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';
import '@/editors/markdown/components/markdown-editor.css';
import '@/editors/markdown/wikilinks/components/wikilinks.css';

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
  /** 위키링크 대상 · 열기 · 새 문서(D-5). 바뀌어도 편집기를 다시 만들지 않는다 */
  wikilinks?: WikilinkSource;
  /** 이 위치(원문 offset)로 커서를 옮기고 화면에 보인다(`[[문서#제목]]`으로 열 때) */
  revealAt?: number | null;
  /** 편집기 밖 기능이 더하는 확장. 바뀌면 편집기를 다시 만들므로 고정해 넘긴다 */
  extension?: Extension;
}

const NO_EXTENSION: Extension = [];

/** Markdown 개발 문서 편집기: CodeMirror 6 + 실시간 미리보기 + 공동 편집 + 본문 댓글 강조(W11-07) */
export function MarkdownEditor({
  doc,
  undoOrigin,
  remoteHold,
  label,
  readOnly = false,
  wikilinks,
  revealAt = null,
  extension = NO_EXTENSION,
}: MarkdownEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const text = useMemo(() => markdownTextOf(doc), [doc]);
  const wikilinkBox = useMemo(() => new WikilinkSourceBox(), []);
  useEffect(() => wikilinkBox.set(wikilinks ?? null), [wikilinkBox, wikilinks]);
  const comments = useCommentRanges(doc, text);
  const extra = useMemo(() => [comments, extension], [comments, extension]);
  const view = useMarkdownView(
    host,
    { text, undoOrigin, remoteHold, label, readOnly, wikilinkBox },
    extra,
  );
  useEffect(() => {
    const current = view.current;
    if (current === null || revealAt === null) {
      return;
    }
    current.dispatch({
      selection: { anchor: revealAt },
      effects: EditorView.scrollIntoView(revealAt, { y: 'start' }),
    });
  }, [view, revealAt, readOnly]);
  return <div ref={host} className="markdown-editor" />;
}
