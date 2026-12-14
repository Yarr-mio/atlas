import type { PresenceColor } from '@polaris/schema';
import type { HTMLAttributes } from 'react';
import { cx } from '@/ui/cx';

export type AvatarSize = 20 | 24 | 32;

const SIZE_CLASS: Record<AvatarSize, string> = {
  20: 'size-5 text-tiny',
  24: 'size-6 text-tiny',
  32: 'size-8 text-caption',
};

const DEFAULT_SIZE: AvatarSize = 24;

/** 접속자 아바타 테두리. 그 사람의 커서 · 이름표 색과 같다(PRESENCE_TOKEN) */
const PRESENCE_RING: Record<PresenceColor, string> = {
  green: 'ring-presence-green',
  violet: 'ring-presence-violet',
  amber: 'ring-presence-amber',
};

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  name: string;
  size?: AvatarSize;
  /** 접속자 이름표 색. 없으면 바탕색 테두리 */
  presence?: PresenceColor;
}

export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}

export function Avatar({
  name,
  size = DEFAULT_SIZE,
  presence,
  className,
  ...rest
}: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-subtle-hover font-medium text-text-accent ring-2 select-none',
        presence ? PRESENCE_RING[presence] : 'ring-surface',
        SIZE_CLASS[size],
        className,
      )}
      {...rest}
    >
      {initialOf(name)}
    </span>
  );
}
