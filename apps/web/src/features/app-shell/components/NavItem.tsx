import { Link } from '@tanstack/react-router';
import type { LinkProps } from '@tanstack/react-router';
import type { ReactNode } from 'react';

const NAV_ITEM_CLASS =
  'flex h-8 items-center gap-2 rounded-control px-2 text-body text-text outline-none focus-visible:shadow-focus [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-icon [&:not([aria-current=page])]:hover:bg-surface-hover aria-[current=page]:bg-surface-selected aria-[current=page]:font-medium aria-[current=page]:text-text-accent aria-[current=page]:[&_svg]:text-icon-accent';

export interface NavItemProps {
  link: LinkProps;
  icon: ReactNode;
  children: ReactNode;
}

export function NavItem({ link, icon, children }: NavItemProps) {
  return (
    <Link {...link} className={NAV_ITEM_CLASS}>
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </Link>
  );
}

const ICON_NAV_ITEM_CLASS =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-control text-icon outline-none focus-visible:shadow-focus [&_svg]:size-5 [&:not([aria-current=page])]:hover:bg-surface-hover aria-[current=page]:bg-accent-subtle aria-[current=page]:text-icon-accent';

export interface IconNavItemProps {
  link: LinkProps;
  icon: ReactNode;
  label: string;
  current?: boolean;
}

export function IconNavItem({ link, icon, label, current }: IconNavItemProps) {
  return (
    <Link
      {...link}
      aria-label={label}
      title={label}
      aria-current={current ? 'page' : undefined}
      className={ICON_NAV_ITEM_CLASS}
    >
      {icon}
    </Link>
  );
}
