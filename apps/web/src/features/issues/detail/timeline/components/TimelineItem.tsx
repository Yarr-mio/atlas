import type { ReactNode } from 'react';
import { relativeTimeLabel } from '@/shared/time';
import { Badge, type BadgeTone, cx } from '@/ui';

const scrollIntoView = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: 'center' });

export interface TimelineItemProps {
  /** 종류 배지(시작 · 진척 · 막힘 · 인계 · 종료 · 댓글) */
  kindLabel: string;
  tone: BadgeTone;
  /** 쓴 사람 이름 */
  actor: string;
  /** 이름 뒤 흐린 글(via Claude Code · 노트북 등). 없으면 시각만 */
  meta?: string;
  createdAt: string;
  /** 주소 `?entry=`로 연 항목이면 화면에 보이게 하고 강조한다 */
  focused: boolean;
  /** 오른쪽 끝 `⋯` 등 */
  actions?: ReactNode;
  children: ReactNode;
}

/** 타임라인 한 줄(E04 Timeline/Item): 점 · 세로줄, 종류 배지 · 이름 · 흐린 메타 · 시각, 그 아래 글 */
export function TimelineItem({
  kindLabel,
  tone,
  actor,
  meta,
  createdAt,
  focused,
  actions,
  children,
}: TimelineItemProps) {
  const time = relativeTimeLabel(createdAt, new Date());
  return (
    <li
      ref={focused ? scrollIntoView : undefined}
      aria-current={focused || undefined}
      className={cx(
        'relative flex gap-3 rounded-control pb-4 pl-1',
        focused && 'bg-accent-subtle',
      )}
    >
      <span
        aria-hidden
        className="mt-2 flex w-2 shrink-0 flex-col items-center self-stretch"
      >
        <span className="size-2 rounded-full border border-border-strong bg-surface" />
        <span className="w-px flex-1 bg-border" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-1.5 text-caption">
          <Badge tone={tone}>{kindLabel}</Badge>
          <span className="text-body-sm font-medium text-text">{actor}</span>
          <span className="truncate text-text-tertiary">
            {meta === undefined ? time : `${meta} · ${time}`}
          </span>
          {actions && <span className="ml-auto shrink-0">{actions}</span>}
        </div>
        {children}
      </div>
    </li>
  );
}
