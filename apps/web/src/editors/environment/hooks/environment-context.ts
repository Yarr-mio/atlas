import type { EnvironmentView } from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

export interface EnvironmentMember {
  readonly userId: string;
  readonly name: string;
}

export interface EnvironmentContextValue {
  readonly doc: Y.Doc;
  readonly undoOrigin: UndoOrigin;
  readonly view: EnvironmentView;
  /** 이름이 겹친 항목 id(두 사람이 동시에 만들었을 때) */
  readonly duplicates: ReadonlySet<string>;
  /** 프로젝트 레포 별칭 */
  readonly repoAliases: readonly string[];
  /** 담당 후보 */
  readonly members: readonly EnvironmentMember[];
  /** 링크로 열어 강조할 항목 */
  readonly focusItemId: string | null;
}

export const EnvironmentContext = createContext<EnvironmentContextValue | null>(
  null,
);

export function useEnvironmentContext(): EnvironmentContextValue {
  const value = useContext(EnvironmentContext);
  if (!value) {
    throw new Error('EnvironmentEditor 안에서만 쓴다');
  }
  return value;
}
