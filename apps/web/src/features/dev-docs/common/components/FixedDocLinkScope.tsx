import { DevDocKind, type FixedDevDocKind } from '@polaris/schema';
import type { ReactNode } from 'react';
import { LinkScopeProvider } from '@/editors/links';
import { ContractSourcesProvider } from '@/editors/links/panel';
import { useLinkScopeValue } from '@/features/link-scope';

/** 기획 항목이 이을 수 있는 항목(엔드포인트 · 테이블)이 든 문서 */
const CONTRACT_KINDS: ReadonlySet<FixedDevDocKind> = new Set([
  DevDocKind.enum.api_spec,
  DevDocKind.enum.erd,
]);

export interface FixedDocLinkScopeProps {
  kind: FixedDevDocKind;
  /** 구조화 본문(head.documents.structured) */
  documentId: string;
  children: ReactNode;
}

/** 공통 문서 본문과 오른쪽 패널이 함께 쓰는 연결 범위: 이어진 기획 항목을 읽고 그 항목으로 간다 */
export function FixedDocLinkScope({
  kind,
  documentId,
  children,
}: FixedDocLinkScopeProps) {
  const scope = useLinkScopeValue(documentId);
  return (
    <LinkScopeProvider value={scope}>
      {CONTRACT_KINDS.has(kind) ? (
        <ContractSourcesProvider scope={scope}>
          {children}
        </ContractSourcesProvider>
      ) : (
        children
      )}
    </LinkScopeProvider>
  );
}
