import type { ReactNode } from 'react';

/** 상세 속성 한 줄 */
export function QaBugProp({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[84px_1fr] items-center gap-2">
      <p className="text-body-sm text-text-secondary">{label}</p>
      <div className="min-w-0 text-body-sm text-text">{children}</div>
    </div>
  );
}
