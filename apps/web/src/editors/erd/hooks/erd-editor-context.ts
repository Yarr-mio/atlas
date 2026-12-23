import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { ErdModel } from '@/editors/erd/lib/erd-model';
import type { RelationLinking } from '@/editors/erd/relations/hooks/use-relation-linking';
import type { UndoOrigin } from '@/shared/undo';

export const EditField = { Name: 'name', DataType: 'dataType' } as const;
export type EditField = (typeof EditField)[keyof typeof EditField];

/** 캔버스에서 바로 고치는 칸(테이블 이름 · 컬럼 이름 · 타입) */
export interface EditTarget {
  readonly id: string;
  readonly field: EditField;
}

export interface ErdEditorValue {
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
  readonly model: ErdModel;
  readonly editing: EditTarget | null;
  readonly edit: (target: EditTarget | null) => void;
  /** `관계 연결` 중이 아니면 null */
  readonly linking: RelationLinking | null;
  /** `[[ERD#테이블.컬럼]]`으로 연 컬럼 */
  readonly focusColumnId: string | null;
}

export const ErdEditorContext = createContext<ErdEditorValue | null>(null);

export function useErdEditor(): ErdEditorValue {
  const value = useContext(ErdEditorContext);
  if (!value) {
    throw new Error('ErdEditorContext가 없다');
  }
  return value;
}
