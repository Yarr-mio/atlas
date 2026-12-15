import {
  deleteScreenNodes,
  screenAbsolutePosition,
  type ScreenNodeView,
  type ScreenPoint,
  setScreenNodeRect,
  updateScreenNode,
} from '@polaris/doc-model';
import { type ScreenNodeDesign, ScreenNodeType } from '@polaris/schema';
import { useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { TextEditingValue } from '@/editors/design-canvas/tools/hooks/text-editing-context';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 입력 중인 글: 고치는 텍스트(id) 또는 새 글(id 없음) */
export interface TextDraft {
  readonly id: string | null;
  /** 캔버스 기준 왼쪽 위 */
  readonly at: ScreenPoint;
  readonly initial: string;
  readonly design: ScreenNodeDesign;
  /** 고치는 텍스트의 상자 폭. 새 글은 내용만큼 넓어진다 */
  readonly width?: number;
}

/** 입력을 마친 글과 입력칸 크기(캔버스 px) */
export interface TextResult {
  readonly text: string;
  readonly width: number;
  readonly height: number;
}

export interface TextDraftInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
  /** 새 글을 그 자리 가장 안쪽 프레임에 텍스트 노드로 만든다 */
  addText: (at: ScreenPoint, result: TextResult) => void;
}

const isBlank = (text: string) => text.trim() === '';

/**
 * 텍스트 입력(CV-5): T로 누른 자리에서 바로 입력, 더블클릭 · Enter로 고침, Esc · 바깥 누름으로 끝.
 * 새 글은 끝낼 때 한 번에 만들어 ⌘Z 한 번에 사라지고, 비운 채 끝내면 만들지 않는다(고치던 글이면 지운다)
 */
export function useTextDraft({
  doc,
  undoOrigin,
  nodes,
  addText,
}: TextDraftInput) {
  const [draft, setDraft] = useState<TextDraft | null>(null);

  const startNew = useCallback((at: ScreenPoint) => {
    setDraft({ id: null, at, initial: '', design: {} });
  }, []);

  const edit = useCallback(
    (id: string) => {
      const node = nodes.find((n) => n.id === id);
      if (node?.type !== ScreenNodeType.enum.text) {
        return;
      }
      setDraft({
        id,
        at: screenAbsolutePosition(nodes, id),
        initial: node.text ?? '',
        design: node.design,
        width: node.width,
      });
    },
    [nodes],
  );

  const finish = useCallback(
    (result: TextResult) => {
      const finished = draft;
      setDraft(null);
      if (!finished) {
        return;
      }
      if (finished.id === null) {
        if (!isBlank(result.text)) {
          addText(finished.at, result);
        }
        return;
      }
      const { id } = finished;
      // 리뷰(2026-12-17): 동작 바뀜. 다른 편집(그리기 · 옮기기 · 명령)과 달리 asUndoStep 없이 써, 바로 앞 편집과 되돌리기 한 번으로 묶일 수 있었다. 글 고치기를 따로 된 단계로 둔다
      asUndoStep(undoOrigin, () => {
        if (isBlank(result.text)) {
          deleteScreenNodes(doc, [id], undoOrigin);
          return;
        }
        doc.transact(() => {
          updateScreenNode(doc, id, { text: result.text });
          setScreenNodeRect(doc, id, { height: result.height });
        }, undoOrigin);
      });
    },
    [draft, doc, undoOrigin, addText],
  );

  const context = useMemo<TextEditingValue>(
    () => ({ editingId: draft?.id ?? null, edit }),
    [draft, edit],
  );

  return { draft, startNew, edit, finish, context };
}
