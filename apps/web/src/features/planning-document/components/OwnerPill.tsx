import type { PlanningOwner } from '@polaris/schema';
import { User } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { Avatar, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const AVATAR_SIZE = 20;

export interface OwnerPillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  owner: PlanningOwner | null;
}

/** 기획 담당 알약(Atlas/DocHeader Owner). 담당이 팀에서 빠졌으면 `담당 없음` */
export function OwnerPill({ owner, ...rest }: OwnerPillProps) {
  return (
    <button
      type="button"
      className={cx(
        'flex h-7.5 max-w-60 items-center gap-1.5 rounded-full border border-border px-2.5 text-body-sm text-text hover:bg-surface-hover',
        FOCUS_RING,
      )}
      {...rest}
    >
      <User aria-hidden className="size-4 shrink-0 text-icon-subtle" />
      {owner ? (
        <>
          <span className="shrink-0 font-medium">담당</span>
          <Avatar aria-hidden name={owner.name} size={AVATAR_SIZE} />
          <span className="truncate">{owner.name}</span>
        </>
      ) : (
        <span className="text-text-placeholder">담당 없음</span>
      )}
    </button>
  );
}
