import { createContext, useContext } from 'react';
import type { ContractRowView } from '@/editors/links/dev/lib/contract-rows';
import type { DevDocRowView } from '@/editors/links/dev/lib/dev-doc-rows';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import type { LinkScope } from '@/editors/links/hooks/link-scope';

/** FR · 화면 하나의 개발 담당과 이은 개발 문서 · 엔드포인트 · 테이블 */
export interface DevItemView {
  /** 받기 전이면 undefined, 담당이 없으면 null */
  readonly assignee: DevLinkAssignee | null | undefined;
  readonly docs: readonly DevDocRowView[];
  readonly contracts: readonly ContractRowView[];
  /** 개발 담당 지정. null이면 해제 */
  readonly assign: (assignee: DevLinkAssignee | null) => void;
}

export interface DevLinksValue {
  readonly scope: LinkScope;
  readonly itemOf: (itemKey: string) => DevItemView;
}

export const DevLinksContext = createContext<DevLinksValue | null>(null);

/** DevLinksProvider나 문서 화면 밖(단독 편집기 테스트 등)이면 null */
export function useDevLinks(): DevLinksValue | null {
  return useContext(DevLinksContext);
}
