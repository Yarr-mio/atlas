import { addIaNode, type IaNodeView, selectIaNodes } from '@polaris/doc-model';
import { useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { IaEditorActions } from '@/editors/ia/hooks/ia-editor-context';
import { useIaLinking } from '@/editors/ia/hooks/use-ia-linking';
import type { UndoOrigin } from '@/shared/undo';

export interface IaEditingInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodeById: ReadonlyMap<string, IaNodeView>;
}

/** 화면에만 있는 상태: 고른 것 · 이름 칸 포커스 요청 · 삭제 확인 · 보여 줄 새 항목 */
function useIaViewState() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [nameFocus, setNameFocus] = useState(0);
  const requestNameFocus = useCallback(() => setNameFocus((n) => n + 1), []);
  const closeDelete = useCallback(() => setDeletingId(null), []);
  const revealed = useCallback(() => setRevealId(null), []);
  return {
    selectedId,
    setSelectedId,
    deletingId,
    setDeletingId,
    closeDelete,
    revealId,
    setRevealId,
    revealed,
    nameFocus,
    requestNameFocus,
  };
}

type ViewState = ReturnType<typeof useIaViewState>;
type Linking = ReturnType<typeof useIaLinking>;

/** 항목 · 패널이 부르는 동작. 이동 연결 고르기 중에는 누른 항목이 출발 · 대상이 된다 */
function useIaActions(
  { doc, undoOrigin, nodeById }: IaEditingInput,
  view: ViewState,
  link: Linking,
) {
  const { setSelectedId, requestNameFocus, setRevealId, setDeletingId } = view;
  const { linking, pick, cancel, start } = link;
  const select = useCallback(
    (id: string | null) => {
      if (!linking) {
        setSelectedId(id);
      } else if (id !== null && nodeById.has(id)) {
        pick(id);
      }
    },
    [linking, pick, nodeById, setSelectedId],
  );
  const focusName = useCallback(
    (id: string) => {
      setSelectedId(id);
      requestNameFocus();
    },
    [setSelectedId, requestNameFocus],
  );
  const addChild = useCallback(
    (parent: string | null) => {
      const id = addIaNode(doc, { parent }, undoOrigin);
      if (id) {
        cancel();
        focusName(id);
        setRevealId(id);
      }
    },
    [doc, undoOrigin, focusName, cancel, setRevealId],
  );
  const actions = useMemo<IaEditorActions>(
    () => ({
      select,
      focusName,
      addChild,
      linkFrom: start,
      requestDelete: setDeletingId,
    }),
    [select, focusName, addChild, start, setDeletingId],
  );
  return { actions, addChild };
}

/** IA 편집 상태: 고른 항목 · 연결, 이름 칸 포커스, 이동 연결 고르기, 삭제 확인, 새 항목 보여 주기 */
export function useIaEditing(input: IaEditingInput) {
  const { doc, undoOrigin, nodeById } = input;
  const view = useIaViewState();
  const { setSelectedId, selectedId, requestNameFocus } = view;
  const link = useIaLinking({
    doc,
    undoOrigin,
    onSource: setSelectedId,
    onCreated: setSelectedId,
  });
  const { linking, cancel, start } = link;
  const { actions, addChild } = useIaActions(input, view, link);
  const selectedNode =
    selectedId !== null && nodeById.has(selectedId) ? selectedId : null;

  /** 도구 모음 `＋ 항목`: 고른 항목의 하위, 없으면 첫 최상위의 하위, 항목이 없으면 최상위 */
  const addFromToolbar = useCallback(
    () => addChild(selectedNode ?? selectIaNodes(doc)[0]?.id ?? null),
    [doc, addChild, selectedNode],
  );
  const toggleLinking = useCallback(
    () => (linking ? cancel() : start(selectedNode)),
    [linking, cancel, start, selectedNode],
  );
  const requestRename = useCallback(() => {
    if (selectedNode) {
      requestNameFocus();
    }
  }, [selectedNode, requestNameFocus]);
  const clear = useCallback(() => {
    setSelectedId(null);
    cancel();
  }, [cancel, setSelectedId]);

  return {
    ...view,
    linking,
    actions,
    addFromToolbar,
    toggleLinking,
    requestRename,
    clear,
  };
}
