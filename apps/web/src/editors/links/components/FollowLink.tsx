import type { MouseEvent, ReactNode } from 'react';
import {
  type LinkDestination,
  useLinkScope,
} from '@/editors/links/hooks/link-scope';
import { useLinkSource } from '@/editors/links/hooks/link-source';

const PRIMARY_BUTTON = 0;

/** 새 탭 · 새 창으로 여는 누름(⌘ · Ctrl · Shift · 가운데 단추)은 브라우저에 맡긴다 */
function opensElsewhere(event: MouseEvent): boolean {
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.button !== PRIMARY_BUTTON
  );
}

export interface FollowLinkProps {
  destination: LinkDestination;
  className?: string;
  children: ReactNode;
}

/**
 * 연결 따라가기(TR-2): 그 항목 주소(`?anchor=`)를 가진 링크. 누르면 그 문서로 가서 항목을 고르고, 주소를 복사해
 * 새 탭에서 열어도 같다(C-6). 한 번 누를 때 한 번만 이동하므로 순환 연결도 멈추지 않는다(TR-1a).
 * 문서 화면 밖이면 글자만 보인다
 */
export function FollowLink({
  destination,
  className,
  children,
}: FollowLinkProps) {
  const scope = useLinkScope();
  const source = useLinkSource();
  if (!scope) {
    return <span className={className}>{children}</span>;
  }
  return (
    <a
      href={scope.hrefOf(destination)}
      className={className}
      onClick={(event) => {
        if (!opensElsewhere(event)) {
          event.preventDefault();
          scope.open(destination, source);
        }
      }}
    >
      {children}
    </a>
  );
}
