import { Link, useParams } from '@tanstack/react-router';
import {
  AlertTriangle,
  ClipboardCheck,
  ListTodo,
  Plus,
  Siren,
} from 'lucide-react';
import { useCanCreateQa } from '@/features/qa/hooks/use-can-create-qa';
import { QA_LIST_NEW } from '@/features/qa/lib/search';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NAV_ITEM_CLASS =
  'flex h-8 items-center gap-2 rounded-control px-2 text-body text-text outline-none focus-visible:shadow-focus [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-icon [&:not([aria-current=page])]:hover:bg-surface-hover aria-[current=page]:bg-surface-selected aria-[current=page]:font-medium aria-[current=page]:text-text-accent aria-[current=page]:[&_svg]:text-icon-accent';

export interface QaSidebarProps {
  ws: string;
  projectKey: string;
}

/** 사이드바 QA 영역, 보고 있는 메뉴 하나만 선택 표시, QA 건 상세는 QA 건으로 표시, QA 건, 버그 리포트, 장애 리포트, 내 할 일, 새 QA 건 */
export function QaSidebar({ ws, projectKey }: QaSidebarProps) {
  const canCreate = useCanCreateQa(ws);
  const inCase = useParams({
    strict: false,
    select: (params) => params.qaKey !== undefined,
  });
  return (
    <>
      <Link
        to="/w/$ws/p/$projectKey/qa"
        params={{ ws, projectKey }}
        activeOptions={{ exact: true }}
        aria-current={inCase ? 'page' : undefined}
        className={cx(NAV_ITEM_CLASS, FOCUS_RING)}
      >
        <ClipboardCheck aria-hidden />
        <span className="min-w-0 flex-1 truncate">QA 건</span>
      </Link>
      <Link
        to="/w/$ws/p/$projectKey/qa/bugs"
        params={{ ws, projectKey }}
        className={cx(NAV_ITEM_CLASS, FOCUS_RING)}
      >
        <AlertTriangle aria-hidden />
        <span className="min-w-0 flex-1 truncate">버그 리포트</span>
      </Link>
      <Link
        to="/w/$ws/p/$projectKey/qa/incidents"
        params={{ ws, projectKey }}
        className={cx(NAV_ITEM_CLASS, FOCUS_RING)}
      >
        <Siren aria-hidden />
        <span className="min-w-0 flex-1 truncate">장애 리포트</span>
      </Link>
      <Link
        to="/w/$ws/p/$projectKey/qa/mine"
        params={{ ws, projectKey }}
        className={cx(NAV_ITEM_CLASS, FOCUS_RING)}
      >
        <ListTodo aria-hidden />
        <span className="min-w-0 flex-1 truncate">내 할 일</span>
      </Link>
      {canCreate && (
        <Link
          to="/w/$ws/p/$projectKey/qa"
          params={{ ws, projectKey }}
          search={{ new: QA_LIST_NEW }}
          className={cx(NAV_ITEM_CLASS, FOCUS_RING)}
        >
          <Plus aria-hidden />
          <span className="min-w-0 flex-1 truncate">새 QA 건</span>
        </Link>
      )}
    </>
  );
}
