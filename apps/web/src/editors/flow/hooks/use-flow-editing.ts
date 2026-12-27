import { deleteFlowItems, selectItem, setFlowLabel } from '@polaris/doc-model';
import { FlowItemType } from '@polaris/schema';
import { useCallback, useRef, useState } from 'react';
import type * as Y from 'yjs';
import type { FlowEditing } from '@/editors/flow/hooks/flow-editor-context';
import type { UndoOrigin } from '@/shared/undo';

const TYPE_FIELD = 'type';
const TEXT_FIELD = 'text';

/** 글이 빈 캔버스 텍스트인지 */
function isEmptyText(doc: Y.Doc, id: string): boolean {
  const fields = selectItem(doc, id)?.fields;
  const text = fields?.[TEXT_FIELD];
  return (
    fields?.[TYPE_FIELD] === FlowItemType.enum.flow_text &&
    (typeof text !== 'string' || text.trim() === '')
  );
}

/** 지금 편집 중인 항목 */
function useEditingState() {
  const [editing, setEditing] = useState<FlowEditing | null>(null);
  // 0ms 연타는 다시 그리기 전에 다음 키가 오므로 지금 편집을 state가 아닌 ref로 읽는다
  const current = useRef<FlowEditing | null>(null);
  const change = useCallback((next: FlowEditing | null) => {
    current.current = next;
    setEditing(next);
  }, []);
  /** 바로 타자(FL-5)로 연 입력칸이 글자를 받는 중인지. 포커스를 받기 전도 포함한다 */
  const isTyping = useCallback(
    () => current.current?.initial !== undefined,
    [],
  );
  return { editing, current, change, isTyping };
}

/**
 * 그 자리 이름 · 글 편집(FL-5 · FL-6). 마치면(value) 저장하고, 취소(null)면 그대로 둔다.
 * 글이 빈 텍스트는 캔버스에 남기지 않는다(R-6). 마치지 않고 다른 항목 편집으로 넘어가도 지운다
 */
export function useFlowEditing(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const { editing, current, change, isTyping } = useEditingState();
  const dropIfEmpty = useCallback(
    (id: string) => {
      if (isEmptyText(doc, id)) {
        deleteFlowItems(doc, [id], undoOrigin);
      }
    },
    [doc, undoOrigin],
  );
  const startEditing = useCallback(
    (next: FlowEditing) => {
      const previous = current.current;
      change(next);
      if (previous && previous.id !== next.id) {
        dropIfEmpty(previous.id);
      }
    },
    [current, change, dropIfEmpty],
  );
  const finishEditing = useCallback(
    (value: string | null) => {
      const finished = current.current;
      if (!finished) {
        return;
      }
      change(null);
      if (value !== null) {
        setFlowLabel(doc, finished.id, value, undoOrigin);
      }
      dropIfEmpty(finished.id);
    },
    [doc, undoOrigin, current, change, dropIfEmpty],
  );
  /** 바로 타자로 연 입력칸이 아직 포커스를 받기 전에 온 글자를 그 칸에 잇는다. 이었으면 true */
  const continueTyping = useCallback(
    (char: string): boolean => {
      const typing = current.current;
      if (typing?.initial === undefined) {
        return false;
      }
      change({ ...typing, initial: typing.initial + char });
      return true;
    },
    [current, change],
  );
  return {
    editing,
    startEditing,
    finishEditing,
    isTyping,
    continueTyping,
  };
}
