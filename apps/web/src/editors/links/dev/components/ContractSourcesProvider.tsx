import type { ReactNode } from 'react';
import { ContractSourcesContext } from '@/editors/links/dev/hooks/contract-sources-context';
import { useContractSourcesValue } from '@/editors/links/dev/hooks/use-contract-sources-value';
import type { LinkScope } from '@/editors/links/hooks/link-scope';

export interface ContractSourcesProviderProps {
  /** documentId가 API 명세 · ERD 본문인 연결 범위 */
  scope: LinkScope;
  children: ReactNode;
}

/** 이어진 기획 항목을 한 번 읽어 상세 · 속성 패널 · 문서 패널이 같은 답을 쓰게 한다 */
export function ContractSourcesProvider({
  scope,
  children,
}: ContractSourcesProviderProps) {
  const value = useContractSourcesValue(scope);
  return (
    <ContractSourcesContext value={value}>{children}</ContractSourcesContext>
  );
}
