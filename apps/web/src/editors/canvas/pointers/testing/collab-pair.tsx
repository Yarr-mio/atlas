import { type ReactNode, StrictMode, useEffect, useRef } from 'react';
import { expect, inject } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { REMOTE_POINTER_TEST_ID } from '@/editors/canvas/pointers/components/RemotePointers';
import { PanelSlot } from '@/editors/canvas/testing/panel-layout';
import { CollabAwarenessProvider, useCollabDocument } from '@/shared/collab';
import { type UndoOrigin, useDocUndo } from '@/shared/undo';

/** 두 사람 화면을 위아래로 둔다 */
export const PAIR_VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 420 };

export const PairLabel = { A: 'a', B: 'b' } as const;
export type PairLabel = (typeof PairLabel)[keyof typeof PairLabel];
const LABELS = Object.values(PairLabel);

export interface PairView {
  readonly label: PairLabel;
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
}

type RenderView = (view: PairView) => ReactNode;

interface MemberProps {
  label: PairLabel;
  documentId: string;
  onSynced: (label: PairLabel, doc: Y.Doc) => void;
  children: RenderView;
}

/** 한 사람의 문서 화면: 실제처럼 Hocuspocus 연결 하나 + awareness + ⌘Z + 오른쪽 패널 자리 */
function Member({ label, documentId, onSynced, children }: MemberProps) {
  const { doc, connection, awareness } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(label, doc);
    }
  }, [synced, label, doc, onSynced]);
  return (
    <div ref={scope} data-testid={label} style={BOX} className="flex">
      <PanelSlot>
        <CollabAwarenessProvider value={awareness}>
          {children({ label, doc, undoOrigin })}
        </CollabAwarenessProvider>
      </PanelSlot>
    </div>
  );
}

/** 같은 문서를 연 두 사람(a · b)의 화면. 둘 다 동기화되면 a의 문서에 seed로 내용을 넣는다 */
export async function renderPair<T>(
  seed: (doc: Y.Doc) => T,
  children: RenderView,
) {
  const documentId = crypto.randomUUID();
  const opened = new Map<PairLabel, Y.Doc>();
  const onSynced = (label: PairLabel, doc: Y.Doc) => opened.set(label, doc);
  const screen = await render(
    <StrictMode>
      {LABELS.map((label) => (
        <Member
          key={label}
          label={label}
          documentId={documentId}
          onSynced={onSynced}
        >
          {children}
        </Member>
      ))}
    </StrictMode>,
  );
  await expect.poll(() => opened.size).toBe(LABELS.length);
  const doc = opened.get(PairLabel.A)!;
  return { screen, doc, seeded: seed(doc) };
}

/** 그 사람 화면의 캔버스 바탕 */
export const paneOf = (label: PairLabel) =>
  page.elementLocator(
    page.getByTestId(label).element().querySelector('.react-flow__pane')!,
  );

/** 그 사람 화면에 보이는 팀원 포인터 */
export const pointerIn = (label: PairLabel) =>
  page.getByTestId(label).getByTestId(REMOTE_POINTER_TEST_ID);
