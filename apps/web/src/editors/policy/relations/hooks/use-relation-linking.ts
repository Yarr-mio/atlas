import { addPolicyRelation } from '@polaris/doc-model';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type {
  RelationLinking,
  RelationLinkTarget,
} from '@/editors/policy/relations/hooks/relation-linking';
import type { UndoOrigin } from '@/shared/undo';

const ESCAPE = 'Escape';
export const DUPLICATE_NOTICE = '이미 연결된 쌍입니다. 다른 대상을 고르세요';

interface LinkState {
  readonly start: RelationLinkTarget | null;
  readonly notice: string | null;
}

const IDLE: LinkState = { start: null, notice: null };

export interface RelationLinkingInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  onCreated: (id: string) => void;
}

/**
 * 도구 모음 `관계 연결`(POL-7): 켜고 → 시작 → 대상을 고르면 관계선이 생기고 꺼진다.
 * 같은 쌍이면 막고 대상을 다시 고르게 한다. Esc로 취소
 */
export function useRelationLinking({
  doc,
  undoOrigin,
  onCreated,
}: RelationLinkingInput) {
  const [state, setState] = useState<LinkState | null>(null);
  const active = state !== null;
  const cancel = useCallback(() => setState(null), []);
  const toggle = useCallback(
    () => setState((current) => (current ? null : IDLE)),
    [],
  );

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === ESCAPE) {
        cancel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active, cancel]);

  const start = state?.start ?? null;
  const pick = useCallback(
    (target: RelationLinkTarget) => {
      if (!start) {
        setState({ start: target, notice: null });
        return;
      }
      const id = addPolicyRelation(
        doc,
        { kind: start.kind, from: start.id, to: target.id },
        undoOrigin,
      );
      if (id) {
        setState(null);
        onCreated(id);
      } else {
        setState({ start, notice: DUPLICATE_NOTICE });
      }
    },
    [doc, undoOrigin, onCreated, start],
  );
  const linking = useMemo<RelationLinking | null>(
    () => (active ? { start, pick } : null),
    [active, start, pick],
  );
  return { linking, notice: state?.notice ?? null, toggle, cancel };
}
