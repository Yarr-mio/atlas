import type { ReactNode } from 'react';
import { cx } from '@/ui';

export interface SettingsSectionProps {
  title: string;
  action?: ReactNode;
  danger?: boolean;
  children?: ReactNode;
}

/** 프로젝트 설정 본문의 흰 카드 (F08) */
export function SettingsSection({
  title,
  action,
  danger,
  children,
}: SettingsSectionProps) {
  return (
    <section
      aria-label={title}
      className={cx(
        'flex flex-col gap-4 rounded-card border bg-surface p-4 shadow-card',
        danger ? 'border-border-danger' : 'border-border',
      )}
    >
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-h3 font-semibold text-text">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
