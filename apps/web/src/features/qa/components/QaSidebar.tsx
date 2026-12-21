import { Link } from '@tanstack/react-router';
import { ClipboardCheck } from 'lucide-react';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NAV_ITEM_CLASS =
  'flex h-8 items-center gap-2 rounded-control px-2 text-body text-text outline-none focus-visible:shadow-focus [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-icon [&:not([aria-current=page])]:hover:bg-surface-hover aria-[current=page]:bg-surface-selected aria-[current=page]:font-medium aria-[current=page]:text-text-accent aria-[current=page]:[&_svg]:text-icon-accent';

export interface QaSidebarProps {
  ws: string;
  projectKey: string;
}

/** 사이드바 QA 영역: QA 건 목록으로 가는 항목 */
export function QaSidebar({ ws, projectKey }: QaSidebarProps) {
  return (
    <Link
      to="/w/$ws/p/$projectKey/qa"
      params={{ ws, projectKey }}
      className={cx(NAV_ITEM_CLASS, FOCUS_RING)}
    >
      <ClipboardCheck aria-hidden />
      <span className="min-w-0 flex-1 truncate">QA 건</span>
    </Link>
  );
}
