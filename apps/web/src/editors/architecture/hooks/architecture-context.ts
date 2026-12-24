import type {
  ArchitectureNodeView,
  ArchitectureView,
} from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { LinkPicking } from '@/editors/canvas';
import type { UndoOrigin } from '@/shared/undo';

/** 프로젝트에 연결된 레포 */
export interface ArchitectureRepo {
  readonly alias: string;
  /** 문서 트리가 이 레포로 걸러져 있다 */
  readonly filtered: boolean;
}

/** 편집기 밖에서 받는 것 */
export interface ArchitectureSource {
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
  readonly repos: readonly ArchitectureRepo[];
  /** 레포 칩을 눌렀다: 문서 트리의 레포 필터를 켜고 끈다 */
  readonly onRepoToggle: (alias: string) => void;
}

export interface ArchitectureEditorValue extends ArchitectureSource {
  readonly view: ArchitectureView;
  readonly nodes: ReadonlyMap<string, ArchitectureNodeView>;
  /** 이름이 겹치는 노드들 */
  readonly duplicates: ReadonlySet<string>;
  /** 캔버스에서 이름을 고치는 노드 */
  readonly renamingId: string | null;
  readonly rename: (id: string | null) => void;
  /** `화살표 잇기` 중이 아니면 null */
  readonly linking: LinkPicking | null;
}

export const ArchitectureEditorContext =
  createContext<ArchitectureEditorValue | null>(null);

export function useArchitectureEditor(): ArchitectureEditorValue {
  const value = useContext(ArchitectureEditorContext);
  if (!value) {
    throw new Error('ArchitectureEditorContext가 없다');
  }
  return value;
}
