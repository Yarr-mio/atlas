import {
  findFixedDocItem,
  fixedDocDependents,
  selectItem,
} from '@polaris/doc-model';
import type { DevDocHead, FixedDevDocKind } from '@polaris/schema';
import { useMemo, useRef } from 'react';
import { TopBarPresence } from '@/features/app-shell';
import { FixedDocEditor } from '@/features/dev-docs/common/components/FixedDocEditor';
import { BodyLoading } from '@/features/dev-docs/components/BodyLoading';
import {
  ConnectionNotices,
  PresenceAvatars,
} from '@/features/document-presence';
import { useReturnItem } from '@/features/link-scope';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

export interface FixedDocBodyProps {
  ws: string;
  projectKey: string;
  head: DevDocHead;
  kind: FixedDevDocKind;
  /** 구조화 본문(head.documents.structured) */
  documentId: string;
  /** `[[문서#이름]]`으로 열었을 때의 이름 */
  heading?: string;
  /** 협업 서버 주소. 기본은 같은 출처 API(테스트가 바꾼다) */
  collabUrl?: string;
}

/**
 * 고정 문서(API 명세 · ERD · 아키텍처 개요 · 환경 · 배포)의 본문: 협업 연결 · 공통 ⌘Z · 접속자 · 저장 알림까지 맡고,
 * 내용은 FixedDocEditor가 그린다
 */
export function FixedDocBody({
  ws,
  projectKey,
  head,
  kind,
  documentId,
  heading,
  collabUrl,
}: FixedDocBodyProps) {
  const { doc, connection, remoteHold, presence } = useCollabDocument(
    documentId,
    collabUrl,
  );
  const scope = useRef<HTMLElement>(null);
  const undoOrigin = useDocUndo(doc, scope, fixedDocDependents);
  const { loaded } = connection;
  const [returnItem] = useReturnItem();
  const focusItemId = useMemo(() => {
    if (!loaded) {
      return null;
    }
    // 기획 칩으로 떠났다가 돌아왔으면 그때 보던 항목이 주소의 이름보다 먼저다
    if (returnItem !== undefined && selectItem(doc, returnItem)) {
      return returnItem;
    }
    return heading === undefined ? null : findFixedDocItem(doc, kind, heading);
  }, [loaded, returnItem, heading, doc, kind]);
  return (
    <section
      ref={scope}
      aria-label="본문"
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <TopBarPresence>
        <PresenceAvatars others={presence.others} />
      </TopBarPresence>
      <ConnectionNotices connection={connection} />
      {loaded ? (
        <FixedDocEditor
          kind={kind}
          ws={ws}
          projectKey={projectKey}
          head={head}
          doc={doc}
          undoOrigin={undoOrigin}
          remoteHold={remoteHold}
          focusItemId={focusItemId}
          heading={focusItemId === null ? heading : undefined}
        />
      ) : (
        <BodyLoading />
      )}
    </section>
  );
}
