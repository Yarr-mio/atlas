import type { HTMLAttributes } from 'react';
import { cx } from '@/ui/cx';

export type AvatarSize = 20 | 24 | 32;

const SIZE_CLASS: Record<AvatarSize, string> = {
  20: 'size-5 text-tiny',
  24: 'size-6 text-tiny',
  32: 'size-8 text-caption',
};

const DEFAULT_SIZE: AvatarSize = 24;

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  name: string;
  size?: AvatarSize;
}

export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}

export function Avatar({
  name,
  size = DEFAULT_SIZE,
  className,
  ...rest
}: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-subtle-hover font-medium text-text-accent ring-2 ring-surface select-none',
        SIZE_CLASS[size],
        className,
      )}
      {...rest}
    >
      {initialOf(name)}
    </span>
  );
}
