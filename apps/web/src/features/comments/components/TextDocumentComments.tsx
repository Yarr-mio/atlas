import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type * as Y from 'yjs';
import { MarkdownCommentsProvider } from '@/editors/markdown/comments';
import { TextCommentsPanel } from '@/features/comments/components/TextCommentsPanel';
import { useTextComments } from '@/features/comments/hooks/use-text-comments';
import { Toast } from '@/ui';

const MISSING_TEXT = '링크의 댓글을 찾을 수 없습니다';

export interface TextDocumentCommentsProps {
  documentId: string;
  /** 그 버전의 Y.Doc(Markdown Y.Text) */
  doc: Y.Doc;
  /** 문서 이름(대상 이름 앞말) */
  title: string;
  /** 오른쪽 패널 `댓글` 탭 자리. 없으면(접힘 · 아직 안 그림) 패널을 그리지 않는다 */
  panelHost: HTMLElement | null;
  /** 대화를 고르면(본문 강조 · 링크) 오른쪽 패널을 `댓글` 탭으로 연다 */
  onReveal: () => void;
  children: ReactNode;
}

/**
 * 개발 문서 본문 댓글(W11-07 I01): Markdown 편집기에 강조할 대화와 고른 글을 잇고,
 * 대화 목록 · 입력은 오른쪽 패널 `댓글` 탭에 그린다. 링크로 연 대화가 없으면 안내
 */
export function TextDocumentComments({
  documentId,
  doc,
  title,
  panelHost,
  onReveal,
  children,
}: TextDocumentCommentsProps) {
  const comments = useTextComments(doc, documentId);
  const { focus, focusId } = comments;
  useEffect(() => {
    if (focusId) {
      onReveal();
    }
  }, [focusId, onReveal]);
  return (
    <MarkdownCommentsProvider value={comments.value}>
      {children}
      {panelHost &&
        createPortal(
          <TextCommentsPanel
            docRef={comments.docRef}
            threads={comments.threads}
            focusId={focusId}
            selection={comments.selection}
            title={title}
            onChoose={comments.choose}
            linkedId={focus.linked}
          />,
          panelHost,
        )}
      {focus.missing && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-comment-panel flex justify-center">
          <Toast className="pointer-events-auto" onDismiss={focus.dismiss}>
            {MISSING_TEXT}
          </Toast>
        </div>
      )}
    </MarkdownCommentsProvider>
  );
}
