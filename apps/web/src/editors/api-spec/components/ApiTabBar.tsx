import type { ReactNode } from 'react';
import {
  API_TABS,
  type ApiTab,
  TAB_LABEL,
} from '@/editors/api-spec/lib/api-tabs';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface ApiTabBarProps {
  value: ApiTab;
  onChange: (tab: ApiTab) => void;
  /** 오른쪽 끝(가져오기 · 내보내기) */
  children?: ReactNode;
}

/** 제목 아래 밑줄 탭(D12). 머리의 아래 선을 덮어 제목과 한 덩어리로 보인다 */
export function ApiTabBar({ value, onChange, children }: ApiTabBarProps) {
  return (
    <div className="relative -mt-px flex items-end justify-between gap-4 border-b border-border-subtle bg-surface px-8">
      <div role="tablist" aria-label="API 명세" className="flex gap-4">
        {API_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => onChange(tab)}
            className={cx(
              '-mb-px border-b-2 px-3 pt-1 pb-2 text-body whitespace-nowrap',
              tab === value
                ? 'border-border-accent font-medium text-text-accent'
                : 'border-transparent text-text-secondary hover:text-text',
              FOCUS_RING,
            )}
          >
            {TAB_LABEL[tab]}
          </button>
        ))}
      </div>
      <div className="flex gap-1 pb-1.5">{children}</div>
    </div>
  );
}
