import '@/editors/ia/components/ia.css';
import {
  type CanvasNodeView,
  type IaSummary,
  selectIaLinks,
  selectIaNodes,
  selectIaSummary,
} from '@polaris/doc-model';
import { Monitor, Plus, Route } from 'lucide-react';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import {
  Canvas,
  type CanvasToolbarProps,
  type CanvasView,
} from '@/editors/canvas';
import { IaAutoFit } from '@/editors/ia/components/IaAutoFit';
import { IaDeleteDialog } from '@/editors/ia/components/IaDeleteDialog';
import {
  IaEditorContext,
  type IaEditorValue,
} from '@/editors/ia/hooks/ia-editor-context';
import { layoutIa } from '@/editors/ia/lib/ia-layout';
import { IaLinkHint } from '@/editors/ia/components/IaLinkHint';
import { IaNode } from '@/editors/ia/components/IaNode';
import { IaPanel } from '@/editors/ia/components/IaPanel';
import { IaZoomKeys } from '@/editors/ia/components/IaZoomKeys';
import { useIaCanvas } from '@/editors/ia/hooks/use-ia-canvas';
import { useIaEditing } from '@/editors/ia/hooks/use-ia-editing';
import { useIaKeys } from '@/editors/ia/hooks/use-ia-keys';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface IaEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

const renderNode = (id: string) => <IaNode id={id} />;

const countText = ({ nodeCount, linkCount }: IaSummary) =>
  `항목 ${nodeCount} · 이동 연결 ${linkCount}`;

interface ToolbarInput {
  onAdd: () => void;
  onLink: () => void;
  linking: boolean;
}

/** 도구 모음(IA-T): 화면에서 가져오기(W08-03까지 꺼 둠) · 이동 연결 | ＋ 항목 */
function useIaToolbar({ onAdd, onLink, linking }: ToolbarInput) {
  return useMemo<CanvasToolbarProps>(
    () => ({
      actions: [
        {
          label: '화면에서 가져오기',
          icon: <Monitor />,
          onClick: () => undefined,
          disabled: true,
        },
        {
          label: '이동 연결',
          icon: <Route />,
          onClick: onLink,
          pressed: linking,
        },
      ],
      create: { label: '항목', icon: <Plus />, onClick: onAdd },
    }),
    [onAdd, onLink, linking],
  );
}

function useIaDocument(doc: Y.Doc) {
  const nodes = useDocSelector(doc, selectIaNodes);
  const links = useDocSelector(doc, selectIaLinks);
  const summary = useDocSelector(doc, selectIaSummary);
  const layout = useMemo(() => layoutIa(nodes), [nodes]);
  const nodeById = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const boxById = useMemo(
    () => new Map<string, CanvasNodeView>(layout.map((box) => [box.id, box])),
    [layout],
  );
  const empty = nodes.length === 1 && links.length === 0;
  return { nodes, links, summary, layout, nodeById, boxById, empty };
}

/** 새 항목이 보이는 화면 밖이면 화면을 옮긴다 */
function useReveal(
  viewRef: RefObject<CanvasView | null>,
  boxById: ReadonlyMap<string, CanvasNodeView>,
  revealId: string | null,
  revealed: () => void,
) {
  useEffect(() => {
    const box = revealId === null ? undefined : boxById.get(revealId);
    if (box && box.width !== undefined && box.height !== undefined) {
      viewRef.current?.reveal({ ...box, width: box.width, height: box.height });
      revealed();
    }
  }, [viewRef, boxById, revealId, revealed]);
}

/** 편집기 문맥 값. 바뀐 칸이 있을 때만 새 값이다 */
function useIaContext(value: IaEditorValue): IaEditorValue {
  const { doc, undoOrigin, nodes, nodeById, boxById, links, empty } = value;
  const { nameFocus, actions } = value;
  return useMemo(
    () => ({
      doc,
      undoOrigin,
      nodes,
      nodeById,
      boxById,
      links,
      empty,
      nameFocus,
      actions,
    }),
    [
      doc,
      undoOrigin,
      nodes,
      nodeById,
      boxById,
      links,
      empty,
      nameFocus,
      actions,
    ],
  );
}

/** IA 편집기(IA-1~13 · IA-T): 공통 캔버스 위 자동 배치 계층도 · 이동 연결 · 오른쪽 패널 */
export function IaEditor({ doc, undoOrigin }: IaEditorProps) {
  const ia = useIaDocument(doc);
  const editing = useIaEditing({ doc, undoOrigin, nodeById: ia.nodeById });
  const viewRef = useRef<CanvasView>(null);
  const scope = useRef<HTMLDivElement>(null);
  const canvas = useIaCanvas({
    doc,
    undoOrigin,
    links: ia.links,
    onCreated: editing.actions.select,
    onDeleted: editing.clear,
  });
  const toolbar = useIaToolbar({
    onAdd: editing.addFromToolbar,
    onLink: editing.toggleLinking,
    linking: editing.linking !== null,
  });
  useIaKeys({
    scope,
    onEscape: editing.clear,
    onRename: editing.requestRename,
  });
  useReveal(viewRef, ia.boxById, editing.revealId, editing.revealed);
  const context = useIaContext({
    doc,
    undoOrigin,
    ...ia,
    nameFocus: editing.nameFocus,
    actions: editing.actions,
  });
  return (
    <IaEditorContext value={context}>
      <div ref={scope} className="relative h-full">
        <Canvas
          doc={doc}
          renderNode={renderNode}
          nodes={ia.layout}
          count={countText(ia.summary)}
          toolbar={ia.empty ? undefined : toolbar}
          origin={undoOrigin}
          viewRef={viewRef}
          keepSelectionVisible
          {...canvas}
          selectedId={editing.selectedId}
          onSelectionChange={editing.actions.select}
        >
          <IaZoomKeys scope={scope} />
          <IaAutoFit layout={ia.layout} />
          <IaPanel selectedId={editing.selectedId} onClose={editing.clear} />
        </Canvas>
        <IaLinkHint linking={editing.linking} />
      </div>
      <IaDeleteDialog
        nodeId={editing.deletingId}
        onClose={editing.closeDelete}
        onDeleted={editing.clear}
      />
    </IaEditorContext>
  );
}
