import type { ReactNode } from 'react';

export interface SettingsCardProps {
  title: string;
  children: ReactNode;
}

/** 개인 설정 본문의 흰 카드 (K01) */
export function SettingsCard({ title, children }: SettingsCardProps) {
  return (
    <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <h2 className="text-h3 font-semibold text-text">{title}</h2>
      {children}
    </section>
  );
}
