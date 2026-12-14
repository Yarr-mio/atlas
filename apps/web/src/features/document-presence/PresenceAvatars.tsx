import { Avatar, cx, Popover } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';
import type { PresencePeer } from '@/shared/collab';

const MAX_VISIBLE = 3;
const PANEL_LABEL = '지금 보고 있는 사람';
const ACTIVITY_LABEL = { editing: '편집 중', viewing: '보는 중' } as const;

export interface PresenceAvatarsProps {
  others: PresencePeer[];
}

function PresenceList({ others }: PresenceAvatarsProps) {
  return (
    <>
      <p className="px-2 pt-2 pb-1 text-caption font-medium text-text-tertiary">
        {PANEL_LABEL}
      </p>
      <ul className="flex flex-col gap-0.5">
        {others.map((user) => (
          <li
            key={user.id}
            className="flex items-center gap-2.5 rounded-sm px-2 py-1.5"
          >
            <Avatar name={user.name} aria-hidden />
            <span className="flex-1 truncate text-body-sm font-medium text-text">
              {user.name}
            </span>
            <span className="text-caption text-text-tertiary">
              {user.editing ? ACTIVITY_LABEL.editing : ACTIVITY_LABEL.viewing}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** 상단 바 "함께 보는 팀원 N"(C-13 · I04). 겹친 아바타, 넘치면 +N. 누르면 "지금 보고 있는 사람" 팝오버(사람만, AG-9) */
export function PresenceAvatars({ others }: PresenceAvatarsProps) {
  if (others.length === 0) {
    return null;
  }
  const visible = others.slice(0, MAX_VISIBLE);
  const hidden = others.length - visible.length;
  return (
    <Popover
      role="dialog"
      label={PANEL_LABEL}
      className="w-65"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`함께 보는 팀원 ${others.length}`}
          className={cx('flex items-center rounded-full', FOCUS_RING)}
        >
          <span className="flex items-center -space-x-2">
            {visible.map((user) => (
              <Avatar
                key={user.id}
                name={user.name}
                presence={user.color}
                aria-hidden
              />
            ))}
          </span>
          {hidden > 0 && (
            <span className="pl-1 text-caption text-text-secondary">
              +{hidden}
            </span>
          )}
        </button>
      )}
    >
      <PresenceList others={others} />
    </Popover>
  );
}
