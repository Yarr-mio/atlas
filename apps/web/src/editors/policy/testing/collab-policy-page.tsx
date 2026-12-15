import { StrictMode, useEffect, useRef, useState } from 'react';
import { expect, inject } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { PolicyEditor } from '@/editors/policy/components/PolicyEditor';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';

const BOX = { width: 1200, height: 760 };

export interface CollabPolicyPageProps {
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
}

/**
 * 실제 문서 화면(DocumentSession · DocumentLayout)과 같은 조건: Hocuspocus provider로 연 문서 + awareness(커서 · 편집 중 알림)
 * + 공통 ⌘Z + 오른쪽 패널 자리(열리면 캔버스 폭을 줄임) 안에 정책 편집기를 둔다
 */
export function CollabPolicyPage({
  documentId,
  onSynced,
}: CollabPolicyPageProps) {
  const { doc, connection, awareness } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [panelSlot, setPanelSlot] = useState<HTMLElement | null>(null);
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(doc);
    }
  }, [synced, doc, onSynced]);
  return (
    <div ref={scope} style={BOX} className="flex">
      <div className="min-w-0 flex-1">
        <CollabAwarenessProvider value={awareness}>
          <RightPanelSlotProvider value={panelSlot}>
            <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
          </RightPanelSlotProvider>
        </CollabAwarenessProvider>
      </div>
      <div ref={setPanelSlot} className="w-90 shrink-0 empty:hidden" />
    </div>
  );
}

/**
 * 앱(main.tsx)처럼 StrictMode 안에서 협업 연결로 정책 편집기를 띄우고, 동기화된 문서에 seed로 내용을 넣는다.
 * StrictMode는 편집기 화면을 붙였다 떼고 다시 붙이므로 그때의 포커스 잃음까지 실제와 같게 겪는다
 */
export async function renderCollabPolicy<T>(seed: (doc: Y.Doc) => T) {
  const opened: { doc?: Y.Doc } = {};
  const screen = await render(
    <StrictMode>
      <CollabPolicyPage
        documentId={crypto.randomUUID()}
        onSynced={(doc) => (opened.doc = doc)}
      />
    </StrictMode>,
  );
  await expect.poll(() => opened.doc).toBeDefined();
  const doc = opened.doc!;
  return { screen, doc, seeded: seed(doc) };
}
