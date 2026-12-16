import type { ReactNode } from 'react';

export interface SpecGroupProps {
  title: string;
  /** 제목 옆 개수 등 */
  count?: string;
  children: ReactNode;
}

/** 연결 명세 안 한 묶음(화면 상태 · 요소 설명 · 기능 명세 …) */
export function SpecGroup({ title, count, children }: SpecGroupProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h4 className="flex items-baseline gap-2">
        <span className="text-body-sm font-semibold text-text">{title}</span>
        {count !== undefined && (
          <span className="text-caption text-text-tertiary">{count}</span>
        )}
      </h4>
      {children}
    </section>
  );
}

/** 빈 목록 안내 */
export function SpecEmpty({ children }: { children: ReactNode }) {
  return <p className="text-body-sm text-text-tertiary">{children}</p>;
}

/** 묶음 아래 단추 줄 */
export function SpecActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-1">{children}</div>;
}
