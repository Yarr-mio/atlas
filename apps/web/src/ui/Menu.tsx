import { Check } from 'lucide-react';
import { createContext, useContext } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { isMenuNavigationKey, nextMenuIndex } from '@/ui/menu-navigation';
import { Popover } from '@/ui/Popover';
import type { PopoverTriggerProps } from '@/ui/Popover';

const ITEM_SELECTOR = '[role^="menuitem"]:not(:disabled)';

const MenuCloseContext = createContext<() => void>(() => undefined);

function menuItems(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
}

function focusFirstItem(menu: HTMLElement) {
  menuItems(menu)[0]?.focus();
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (!isMenuNavigationKey(event.key)) {
    return;
  }
  event.preventDefault();
  const items = menuItems(event.currentTarget);
  const current = items.findIndex((item) => item === document.activeElement);
  items[nextMenuIndex(current, items.length, event.key)]?.focus();
}

export interface MenuProps {
  trigger: (props: PopoverTriggerProps) => ReactNode;
  label: string;
  className?: string;
  children: ReactNode;
}

export function Menu({ trigger, label, className, children }: MenuProps) {
  return (
    <Popover
      trigger={trigger}
      role="menu"
      label={label}
      className={className}
      onOpen={focusFirstItem}
      onKeyDown={moveFocus}
    >
      {(close) => <MenuCloseContext value={close}>{children}</MenuCloseContext>}
    </Popover>
  );
}

export type MenuItemTone = 'default' | 'danger';

const TONE_CLASS: Record<MenuItemTone, { text: string; icon: string }> = {
  default: { text: 'text-text', icon: 'text-icon' },
  danger: { text: 'text-text-danger', icon: 'text-text-danger' },
};

export interface MenuItemProps {
  onSelect: () => void;
  tone?: MenuItemTone;
  selected?: boolean;
  shortcut?: string;
  icon?: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}

export function MenuItem({
  onSelect,
  tone = 'default',
  selected,
  shortcut,
  icon,
  disabled,
  children,
}: MenuItemProps) {
  const close = useContext(MenuCloseContext);
  const isRadio = selected !== undefined;

  const handleClick = () => {
    onSelect();
    close();
  };

  return (
    <button
      type="button"
      role={isRadio ? 'menuitemradio' : 'menuitem'}
      aria-checked={isRadio ? selected : undefined}
      disabled={disabled}
      tabIndex={-1}
      onClick={handleClick}
      className={cx(
        'flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover focus-visible:bg-surface-hover disabled:cursor-not-allowed disabled:text-text-disabled [&_svg]:size-4',
        TONE_CLASS[tone].text,
        selected && 'text-text-accent',
      )}
    >
      {icon && (
        <span className={cx('flex', TONE_CLASS[tone].icon)}>{icon}</span>
      )}
      <span className="flex-1">{children}</span>
      {shortcut && (
        <span className="text-caption text-text-tertiary">{shortcut}</span>
      )}
      {selected && <Check aria-hidden className="text-icon-accent" />}
    </button>
  );
}

export function MenuSeparator() {
  return (
    <div role="separator" className="py-1">
      <div className="h-px bg-border-subtle" />
    </div>
  );
}
