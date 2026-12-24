import type { ApiSpecView } from '@polaris/doc-model';
import { createContext, type ReactNode, useContext } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

export interface ErdLinkProps {
  /** 이은 ERD 테이블 항목 id */
  tableId: string | null;
  onChange: (tableId: string | null) => void;
}

export interface ApiSpecContextValue {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  spec: ApiSpecView;
  /** 이름이 겹친 항목들. 두 사람이 동시에 만들면 둘 다 남는다 */
  duplicates: ReadonlySet<string>;
  /** 고를 수 있는 레포 별칭 */
  repoAliases: readonly string[];
  /** 그 항목이 있는 탭을 열고 고른다 */
  open: (itemId: string) => void;
  /** 스키마의 ERD 테이블 잇기. ERD 문서를 읽는 일은 편집기 밖에서 한다 */
  renderErdLink?: (props: ErdLinkProps) => ReactNode;
}

export const ApiSpecContext = createContext<ApiSpecContextValue | null>(null);

export function useApiSpec(): ApiSpecContextValue {
  const value = useContext(ApiSpecContext);
  if (value === null) {
    throw new Error('ApiSpecContext가 없다');
  }
  return value;
}
