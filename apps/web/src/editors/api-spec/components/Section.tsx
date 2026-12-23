import { type ReactNode, useId } from 'react';

export interface SectionProps {
  title: string;
  /** 제목 옆(`요청 · SavedPostingCreate`) */
  aside?: ReactNode;
  children?: ReactNode;
}

/** 상세의 한 묶음(D12): 굵은 소제목과 내용 */
export function Section({ title, aside, children }: SectionProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex min-h-5 items-center gap-1.5 text-body-sm font-semibold text-text">
        <h3 id={titleId}>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
