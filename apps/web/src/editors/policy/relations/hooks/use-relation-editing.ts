import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import { usePolicyRelations } from '@/editors/policy/relations/hooks/use-policy-relations';
import { useRelationLinking } from '@/editors/policy/relations/hooks/use-relation-linking';
import type { UndoOrigin } from '@/shared/undo';

/** 고른 캔버스 항목 · 방금 만든 관계선(이름 칸에 바로 쓴다) */
function useRelationSelection() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const onCreated = useCallback((id: string) => {
    setCreatedId(id);
    setSelectedId(id);
  }, []);
  const clear = useCallback(() => setSelectedId(null), []);
  return { selectedId, setSelectedId, createdId, onCreated, clear };
}

/** 정책 편집기의 관계선 상태: 선택 · 캔버스 선 처리기 · `관계 연결` 고르기 */
export function useRelationEditing(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const selection = useRelationSelection();
  const canvas = usePolicyRelations({
    doc,
    undoOrigin,
    onCreated: selection.onCreated,
    onDeleted: selection.clear,
  });
  const link = useRelationLinking({
    doc,
    undoOrigin,
    onCreated: selection.onCreated,
  });
  return { selection, canvas, link };
}
