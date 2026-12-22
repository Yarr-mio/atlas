import { type DevDocCategory, DocumentVariant } from '@polaris/schema';
import { type ReactNode, useRef, useState } from 'react';
import type * as Y from 'yjs';
import {
  MarkdownEditor,
  MissingSectionsWarning,
  type WikilinkSource,
} from '@/editors/markdown';
import { TextDocumentComments } from '@/features/comments';
import { TopBarPresence } from '@/features/app-shell';
import {
  ConnectionNotices,
  PresenceAvatars,
} from '@/features/document-presence';
import { useHeadingReveal } from '@/features/dev-docs/hooks/use-heading-reveal';
import {
  BODY_VARIANT_LABEL,
  type BodyVariant,
} from '@/features/dev-docs/lib/variant';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';
import { Button, Skeleton } from '@/ui';

export interface DevDocVersionProps {
  documentId: string;
  variant: BodyVariant;
  /** 공통 자유 문서는 null: 템플릿이 없어 필수 섹션 경고도 없다 */
  category: DevDocCategory | null;
  /** 협업 서버 주소. 기본은 같은 출처 API(테스트가 바꾼다) */
  collabUrl?: string;
  /** 위키링크 대상 · 열기 · 새 문서(D-5) */
  wikilinks?: WikilinkSource;
  /** `[[문서#제목]]`으로 열었을 때 보일 제목 */
  heading?: string;
  /** 이 버전에 그 제목이 없을 때(다른 버전에서 찾게 한다) */
  onHeadingMissing?: () => void;
  /** 본문 댓글(W11-07 I01). 없으면(편집기만 보는 테스트) 댓글 없이 그린다 */
  comments?: DevDocVersionComments;
}

/** 본문 댓글에 필요한 것: 문서 이름(대상 이름 앞말) · 오른쪽 패널 `댓글` 탭 자리 · 탭 열기 */
export interface DevDocVersionComments {
  title: string;
  host: HTMLElement | null;
  onReveal: () => void;
}

function WithComments({
  documentId,
  doc,
  comments,
  children,
}: {
  documentId: string;
  doc: Y.Doc;
  comments: DevDocVersionComments | undefined;
  children: ReactNode;
}) {
  return comments ? (
    <TextDocumentComments
      documentId={documentId}
      doc={doc}
      title={comments.title}
      panelHost={comments.host}
      onReveal={comments.onReveal}
    >
      {children}
    </TextDocumentComments>
  ) : (
    children
  );
}

/** AI용 읽기 화면의 [편집](D-9) */
function EditButton({ onEdit }: { onEdit: () => void }) {
  return (
    <div className="flex justify-end">
      <Button size="sm" variant="secondary" onClick={onEdit}>
        편집
      </Button>
    </div>
  );
}

/** 불러오는 중(D06) */
function VersionLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="불러오는 중"
      className="flex flex-col gap-3"
    >
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

/**
 * 버전 하나(document 하나)의 본문: 협업 연결 · 공통 ⌘Z · 저장 알림(D07) · 불러오는 중(D06).
 * 사람용은 편집기 + 필수 섹션 누락 경고(D-4), AI용은 읽기 화면에서 [편집]으로 고친다(D-9).
 * 본문 글을 골라 댓글을 단다(W11-07 I01, 목록은 오른쪽 패널 `댓글` 탭)
 */
export function DevDocVersion({
  documentId,
  variant,
  category,
  collabUrl,
  wikilinks,
  heading,
  onHeadingMissing,
  comments,
}: DevDocVersionProps) {
  const { doc, connection, remoteHold, presence } = useCollabDocument(
    documentId,
    collabUrl,
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const human = variant === DocumentVariant.enum.human;
  const [editing, setEditing] = useState(human);
  const revealAt = useHeadingReveal({
    doc,
    loaded: connection.loaded,
    heading,
    onMissing: onHeadingMissing,
  });
  return (
    <div ref={scope} className="flex flex-col gap-4">
      <TopBarPresence>
        <PresenceAvatars others={presence.others} />
      </TopBarPresence>
      <ConnectionNotices connection={connection} />
      {!editing && <EditButton onEdit={() => setEditing(true)} />}
      {connection.loaded ? (
        <>
          {human && category !== null && (
            <MissingSectionsWarning doc={doc} category={category} />
          )}
          <WithComments documentId={documentId} doc={doc} comments={comments}>
            <MarkdownEditor
              doc={doc}
              undoOrigin={undoOrigin}
              remoteHold={remoteHold}
              label={`${BODY_VARIANT_LABEL[variant]} 본문`}
              readOnly={!editing}
              wikilinks={wikilinks}
              revealAt={revealAt}
            />
          </WithComments>
        </>
      ) : (
        <VersionLoading />
      )}
    </div>
  );
}
