import { type DevDocCategory, DocumentVariant } from '@polaris/schema';
import { useRef, useState } from 'react';
import {
  MarkdownEditor,
  MissingSectionsWarning,
  type WikilinkSource,
} from '@/editors/markdown';
import { ConnectionNotices } from '@/features/document-presence';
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
 * 사람용은 편집기 + 필수 섹션 누락 경고(D-4), AI용은 읽기 화면에서 [편집]으로 고친다(D-9)
 */
export function DevDocVersion({
  documentId,
  variant,
  category,
  collabUrl,
  wikilinks,
  heading,
  onHeadingMissing,
}: DevDocVersionProps) {
  const { doc, connection, remoteHold } = useCollabDocument(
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
      <ConnectionNotices connection={connection} />
      {!editing && (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setEditing(true)}
          >
            편집
          </Button>
        </div>
      )}
      {connection.loaded ? (
        <>
          {human && category !== null && (
            <MissingSectionsWarning doc={doc} category={category} />
          )}
          <MarkdownEditor
            doc={doc}
            undoOrigin={undoOrigin}
            remoteHold={remoteHold}
            label={`${BODY_VARIANT_LABEL[variant]} 본문`}
            readOnly={!editing}
            wikilinks={wikilinks}
            revealAt={revealAt}
          />
        </>
      ) : (
        <VersionLoading />
      )}
    </div>
  );
}
