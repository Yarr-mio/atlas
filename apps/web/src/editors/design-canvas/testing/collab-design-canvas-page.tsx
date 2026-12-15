import { StrictMode, useEffect, useRef, useState } from 'react';
import { expect, inject } from 'vitest';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { DesignCanvasEditor } from '@/editors/design-canvas/components/DesignCanvasEditor';
import type { AssetTarget } from '@/shared/asset-upload';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';

export const PAGE_BOX = { width: 1000, height: 640 };

export interface CollabDesignCanvasPageProps {
  label: string;
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
  /** 이미지를 올릴 프로젝트(CV-4 테스트) */
  assets?: AssetTarget;
}

/**
 * 실제 문서 화면(DocumentSession · DocumentLayout)과 같은 조건: Hocuspocus provider로 연 문서 + awareness
 * + 공통 ⌘Z + 오른쪽 패널 자리 안에 디자인 캔버스를 둔다
 */
export function CollabDesignCanvasPage({
  label,
  documentId,
  onSynced,
  assets,
}: CollabDesignCanvasPageProps) {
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
    <div ref={scope} data-testid={label} style={PAGE_BOX} className="flex">
      <div className="min-w-0 flex-1">
        <CollabAwarenessProvider value={awareness}>
          <RightPanelSlotProvider value={panelSlot}>
            <DesignCanvasEditor
              doc={doc}
              undoOrigin={undoOrigin}
              {...(assets ? { assets } : {})}
            />
          </RightPanelSlotProvider>
        </CollabAwarenessProvider>
      </div>
      <div ref={setPanelSlot} className="w-90 shrink-0 empty:hidden" />
    </div>
  );
}

/**
 * 앱(main.tsx)처럼 StrictMode 안에서 협업 연결로 디자인 캔버스를 띄운다. labels마다 같은 문서를 여는 화면 하나씩.
 * 동기화된 첫 문서에 seed로 내용을 넣는다
 */
export async function renderCollabDesignCanvas<T>(
  seed: (doc: Y.Doc) => T,
  labels: readonly string[] = ['a'],
  assets?: AssetTarget,
) {
  const documentId = crypto.randomUUID();
  const opened = new Map<string, Y.Doc>();
  const screen = await render(
    <StrictMode>
      {labels.map((label) => (
        <CollabDesignCanvasPage
          key={label}
          label={label}
          documentId={documentId}
          onSynced={(doc) => opened.set(label, doc)}
          {...(assets ? { assets } : {})}
        />
      ))}
    </StrictMode>,
  );
  await expect.poll(() => opened.size).toBe(labels.length);
  const docs = labels.map((label) => opened.get(label)!);
  return { screen, docs, seeded: seed(docs[0]!) };
}
