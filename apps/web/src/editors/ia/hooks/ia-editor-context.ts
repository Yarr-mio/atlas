import type {
  CanvasNodeView,
  IaLinkView,
  IaNodeView,
} from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { ScreenSource } from '@/editors/links';
import type { UndoOrigin } from '@/shared/undo';

/** 편집기 화면이 항목 · 패널에 내려 주는 동작 */
export interface IaEditorActions {
  readonly select: (id: string | null) => void;
  /** 항목을 고르고 패널 이름 칸을 전체 선택한다(IA-5) */
  readonly focusName: (id: string) => void;
  readonly addChild: (parent: string) => void;
  /** 이 항목에서 출발하는 이동 연결을 고르기 시작한다(IA-8 패널 `＋ 추가`) */
  readonly linkFrom: (source: string) => void;
  readonly requestDelete: (id: string) => void;
}

export interface IaEditorValue {
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
  readonly nodes: readonly IaNodeView[];
  readonly nodeById: ReadonlyMap<string, IaNodeView>;
  readonly boxById: ReadonlyMap<string, CanvasNodeView>;
  readonly links: readonly IaLinkView[];
  /** 최상위 하나만 있는 빈 IA(C22) */
  readonly empty: boolean;
  /** 패널 이름 칸을 전체 선택할 때마다 바뀐다 */
  readonly nameFocus: number;
  readonly actions: IaEditorActions;
  /** 같은 프로젝트 화면 설계의 화면(IA-2 · IA-4). 아직 못 읽었거나 문서 화면 밖이면 null */
  readonly screens: ScreenSource | null;
}

export const IaEditorContext = createContext<IaEditorValue | null>(null);

export function useIaEditor(): IaEditorValue {
  const value = useContext(IaEditorContext);
  if (!value) {
    throw new Error('IA 편집기 밖에서 썼다');
  }
  return value;
}
