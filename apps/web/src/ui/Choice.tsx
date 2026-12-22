import { Check } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';

type NativeProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export interface ChoiceProps extends NativeProps {
  /** 상자 옆 글. 눌러도 고른다(label 안) */
  children: ReactNode;
}

const LABEL_CLASS =
  'flex min-h-8 cursor-pointer items-center gap-2 rounded-control px-2 text-body-sm text-text hover:bg-surface-hover has-disabled:cursor-not-allowed has-disabled:text-text-disabled';
const BOX_CLASS = cx(
  FOCUS_RING,
  'peer size-4 shrink-0 cursor-pointer appearance-none border border-border-strong bg-surface checked:border-accent checked:bg-accent disabled:cursor-not-allowed disabled:bg-surface-muted',
);

/**
 * 디자인 시스템 체크박스(D04 필터 팝오버). `@/ui` 묶음에 넣지 않고 `@/ui/Choice`로 가져온다(첫 화면 JS에 들어가지 않게). 기본 input을 그대로 두고 모양만 토큰으로 입혀
 * 키보드(Space) · 스크린 리더 동작은 브라우저 기본과 같다
 */
export function Checkbox({ children, className, ...input }: ChoiceProps) {
  return (
    <label className={cx(LABEL_CLASS, className)}>
      <span className="relative inline-flex">
        <input
          type="checkbox"
          className={cx(BOX_CLASS, 'rounded-sm')}
          {...input}
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute inset-0.5 hidden size-3 text-icon-inverse peer-checked:block"
        />
      </span>
      {children}
    </label>
  );
}

/** 디자인 시스템 라디오. 같은 name끼리 방향키로 옮기는 기본 동작 그대로 */
export function Radio({ children, className, ...input }: ChoiceProps) {
  return (
    <label className={cx(LABEL_CLASS, className)}>
      <span className="relative inline-flex">
        <input
          type="radio"
          className={cx(BOX_CLASS, 'rounded-full')}
          {...input}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-1 hidden rounded-full bg-surface peer-checked:block"
        />
      </span>
      {children}
    </label>
  );
}
