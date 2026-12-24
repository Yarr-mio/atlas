import {
  Badge,
  type BadgeTone,
  cx,
  Menu,
  MenuItem,
  type SelectOption,
} from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface BadgeMenuProps<T extends string> {
  /** 접근 이름(`상태` · `인증`) */
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  tone: BadgeTone;
  dot?: boolean;
  className?: string;
  onChange: (value: T) => void;
}

/** 배지로 보이고 누르면 고르는 칸(메서드 · 상태 · 인증 · 레포 · 스키마 종류) */
export function BadgeMenu<T extends string>({
  label,
  value,
  options,
  tone,
  dot,
  className,
  onChange,
}: BadgeMenuProps<T>) {
  const text = options.find((option) => option.value === value)?.label ?? value;
  return (
    <Menu
      label={label}
      trigger={(props) => (
        <button
          type="button"
          aria-label={`${label}: ${text}`}
          className={cx('flex shrink-0 rounded-full', FOCUS_RING)}
          {...props}
        >
          <Badge tone={tone} dot={dot} className={cx('px-2', className)}>
            {text}
          </Badge>
        </button>
      )}
    >
      {options.map((option) => (
        <MenuItem
          key={option.value}
          selected={option.value === value}
          onSelect={() => onChange(option.value)}
        >
          {option.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
