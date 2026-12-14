import type { PresenceUser } from '@polaris/schema';
import { Avatar } from '@/ui';

const MAX_VISIBLE = 3;

export interface PresenceAvatarsProps {
  others: PresenceUser[];
}

/** 상단 바 "함께 보는 팀원 N"(C-13 · I04). 겹친 아바타, 넘치면 +N. 호버하면 이름 */
export function PresenceAvatars({ others }: PresenceAvatarsProps) {
  if (others.length === 0) {
    return null;
  }
  const visible = others.slice(0, MAX_VISIBLE);
  const hidden = others.length - visible.length;
  return (
    <div
      role="group"
      aria-label={`함께 보는 팀원 ${others.length}`}
      className="flex items-center -space-x-2"
    >
      {visible.map((user) => (
        <Avatar key={user.id} name={user.name} presence={user.color} />
      ))}
      {hidden > 0 && (
        <span className="pl-3 text-caption text-text-secondary">+{hidden}</span>
      )}
    </div>
  );
}
