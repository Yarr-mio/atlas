import '@/editors/ia/components/ia.css';
import {
  type CanvasNodeView,
  type IaSummary,
  selectIaLinks,
  selectIaNodes,
  selectIaSummary,
} from '@polaris/doc-model';
import { Monitor, Plus, Route } from 'lucide-react';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import {
  Canvas,
  type CanvasToolbarProps,
  type CanvasView,
  SINGLE_CANVAS_PAGE,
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
import { useIaScreenImport } from '@/editors/ia/hooks/use-ia-screen-import';
import type { FollowRequest, ScreenSource } from '@/editors/links';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface IaEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 같은 프로젝트 화면 설계의 화면(연결 화면 · 화면에서 가져오기). 없으면 두 기능을 끈다 */
  screens?: ScreenSource | null;
  /** 연결 따라가기로 고를 항목(TR-2) */
  follow?: FollowRequest;
}

const renderNode = (id: string) => <IaNode id={id} />;

const countText = ({ nodeCount, linkCount }: IaSummary) =>
  `항목 ${nodeCount} · 이동 연결 ${linkCount}`;

interface ToolbarInput {
  onAdd: () => void;
  onLink: () => void;
  /** 화면 설계를 읽지 못했으면 null(버튼을 끈다) */
  onImport: (() => void) | null;
  linking: boolean;
}

/** 도구 모음(IA-T): 화면에서 가져오기 · 이동 연결 | ＋ 항목 */
function useIaToolbar({ onAdd, onLink, onImport, linking }: ToolbarInput) {
  return useMemo<CanvasToolbarProps>(
    () => ({
      actions: [
        {
          label: '화면에서 가져오기',
          icon: <Monitor />,
          onClick: () => onImport?.(),
          disabled: onImport === null,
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
    [onAdd, onLink, onImport, linking],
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

type IaContextBase = Omit<IaEditorValue, 'nameFocus' | 'actions'>;

/** 편집기 문맥 값. 바뀐 칸이 있을 때만 새 값이다 */
function useIaContext(
  base: IaContextBase,
  { nameFocus, actions }: Pick<IaEditorValue, 'nameFocus' | 'actions'>,
): IaEditorValue {
  const { doc, undoOrigin, nodes, nodeById, boxById, links, empty } = base;
  const { screens } = base;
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
      screens,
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
      screens,
    ],
  );
}

type IaEditing = ReturnType<typeof useIaEditing>;

/** 연결을 따라 도착하면(TR-2) 그 항목을 고르고 보여 준다. 새 요청마다 한 번 */
function useIaFollow(follow: FollowRequest | undefined, editing: IaEditing) {
  const [handled, setHandled] = useState<FollowRequest>();
  if (follow && follow !== handled) {
    setHandled(follow);
    editing.setSelectedId(follow.itemId);
    editing.setRevealId(follow.itemId);
  }
}

/** IA 편집기(IA-1~13 · IA-T): 공통 캔버스 위 자동 배치 계층도 · 이동 연결 · 오른쪽 패널 */
export function IaEditor(props: IaEditorProps) {
  const { doc, undoOrigin, screens = null, follow } = props;
  const ia = useIaDocument(doc);
  const editing = useIaEditing({ doc, undoOrigin, nodeById: ia.nodeById });
  useIaFollow(follow, editing);
  const importScreens = useIaScreenImport(doc, undoOrigin, screens);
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
    onImport: importScreens,
    linking: editing.linking !== null,
  });
  useIaKeys({
    scope,
    onEscape: editing.clear,
    onRename: editing.requestRename,
  });
  useReveal(viewRef, ia.boxById, editing.revealId, editing.revealed);
  const context = useIaContext({ doc, undoOrigin, screens, ...ia }, editing);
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
          pointerPage={SINGLE_CANVAS_PAGE}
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
