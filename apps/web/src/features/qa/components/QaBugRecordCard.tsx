import type { ReactNode } from 'react';

/** 본문 아래 회색 기록 카드, 제목과 작성자와 시각 */
export function QaBugRecordCard({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: ReactNode;
}) {
  return (
    <article className="flex flex-col gap-2 rounded-card bg-surface-muted px-4 py-3">
      <header className="flex flex-wrap items-baseline gap-2">
        <h2 className="text-body-sm font-semibold text-text">{title}</h2>
        <p className="text-caption text-text-tertiary">{meta}</p>
      </header>
      {children}
    </article>
  );
}

export function QaBugRecordLine({ children }: { children: ReactNode }) {
  return (
    <p className="text-body-sm break-words whitespace-pre-wrap text-text">
      {children}
    </p>
  );
}
