import type { ReactNode } from 'react';
import type * as Y from 'yjs';
import { DevLinksContext } from '@/editors/links/dev/hooks/dev-links-context';
import { useDevLinksValue } from '@/editors/links/dev/hooks/use-dev-links-value';
import { type LinkScope, useLinkScope } from '@/editors/links/hooks/link-scope';

export interface DevLinksProviderProps {
  doc: Y.Doc;
  children: ReactNode;
}

function ScopedProvider({
  doc,
  scope,
  children,
}: DevLinksProviderProps & { scope: LinkScope }) {
  return (
    <DevLinksContext value={useDevLinksValue(doc, scope)}>
      {children}
    </DevLinksContext>
  );
}

/** 문서 한 장의 개발 담당 · 개발 문서를 한 번만 읽어 아래 행 · 패널 · 카드에 내려 준다(CD-3). 문서 화면 밖이면 그대로 그린다 */
export function DevLinksProvider({ doc, children }: DevLinksProviderProps) {
  const scope = useLinkScope();
  return scope ? (
    <ScopedProvider doc={doc} scope={scope}>
      {children}
    </ScopedProvider>
  ) : (
    children
  );
}
