import type { ReactNode } from 'react';

/** 인증 카드 안의 "이름 – 값" 목록 (A03 · K03) */
export function InfoList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 rounded-control bg-surface-subtle px-3 py-2.5 text-body-sm">
      {children}
    </dl>
  );
}

export function InfoListRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <>
      <dt className="text-text-tertiary">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-text">{children}</dd>
    </>
  );
}
