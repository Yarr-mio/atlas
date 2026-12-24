import type { ReactNode } from 'react';
import { LinkSourceContext } from '@/editors/links/hooks/link-source';
import { useForgetOnClose } from '@/editors/links/hooks/use-forget-on-close';

export interface LinkSourceProps {
  itemId: string;
  children: ReactNode;
}

/** 항목 패널을 감싼다: 안에서 연결을 따라갔다가 뒤로 오면 이 항목의 패널로 돌아온다. 닫으면 그만둔다 */
export function LinkSource({ itemId, children }: LinkSourceProps) {
  useForgetOnClose(itemId);
  return <LinkSourceContext value={itemId}>{children}</LinkSourceContext>;
}
