import { type ReactNode, useEffect } from 'react';
import { useLinkScope } from '@/editors/links/hooks/link-scope';
import { LinkSourceContext } from '@/editors/links/hooks/link-source';

export interface LinkSourceProps {
  itemId: string;
  children: ReactNode;
}

/** 항목 패널을 감싼다: 안에서 연결을 따라갔다가 뒤로 오면 이 항목의 패널로 돌아온다 */
export function LinkSource({ itemId, children }: LinkSourceProps) {
  const settle = useLinkScope()?.settle;
  useEffect(() => settle?.(itemId), [settle, itemId]);
  return <LinkSourceContext value={itemId}>{children}</LinkSourceContext>;
}
