import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

export interface DesignSectionProps {
  /** 접힌 제목 옆 요약(예: "텍스트 · 모양") */
  hint: string;
  /** 처음부터 펼친다 */
  open?: boolean;
  children: ReactNode;
}

/** 디자인 속성 절(FL-8 접힌 절 · CV-30) */
export function DesignSection({ hint, open, children }: DesignSectionProps) {
  return (
    <details open={open} className="group border-t border-border-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="size-4 text-icon transition-transform group-open:rotate-90"
        />
        <span className="text-body font-semibold text-text">디자인 속성</span>
        <span className="text-caption text-text-tertiary">{hint}</span>
      </summary>
      <div className="flex flex-col gap-5 px-4 pb-4">{children}</div>
    </details>
  );
}
