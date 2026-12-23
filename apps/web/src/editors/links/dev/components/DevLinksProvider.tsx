import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type * as Y from 'yjs';
import { DevLinksContext } from '@/editors/links/dev/hooks/dev-links-context';
import { useDevAssign } from '@/editors/links/dev/hooks/use-dev-link-list';
import { useDevLinksValue } from '@/editors/links/dev/hooks/use-dev-links-value';
import { type LinkScope, useLinkScope } from '@/editors/links/hooks/link-scope';
import { errorMessage } from '@/shared/api-client';
import { Toast } from '@/ui';

const ASSIGN_FAILED = '개발 담당을 바꾸지 못했습니다';

export interface DevLinksProviderProps {
  doc: Y.Doc;
  children: ReactNode;
}

function ScopedProvider({
  doc,
  scope,
  children,
}: DevLinksProviderProps & { scope: LinkScope }) {
  const { assign, failure, dismiss } = useDevAssign(scope);
  return (
    <DevLinksContext value={useDevLinksValue(doc, scope, assign)}>
      {children}
      {failure &&
        createPortal(
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
            <Toast tone="danger" onDismiss={dismiss}>
              {errorMessage(failure, ASSIGN_FAILED)}
            </Toast>
          </div>,
          document.body,
        )}
    </DevLinksContext>
  );
}

/**
 * 문서 한 장의 개발 담당 · 개발 문서를 한 번만 읽어 아래 행 · 패널 · 카드에 내려 준다(CD-3). 담당 저장이 거절되면 여기서 알려,
 * 그 사이 패널을 닫거나 다른 항목을 골라도 이유가 보인다. 문서 화면 밖이면 그대로 그린다
 */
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
