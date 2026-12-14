import { PLANNING_KIND_ICON, PLANNING_KIND_LABEL } from '@/features/app-shell';
import type { PlanningKind } from '@/features/app-shell';

/**
 * 기획 문서 머리(DS-8 · Atlas/DocHeader) 1줄: 문서 아이콘 타일 · 종류 이름.
 * 버전 · 승인 배지(W09) · 담당(W12) · `⋯` 내보내기(W10) · `새 버전`은 그 웨이브에서 붙인다
 */
export function DocHeader({ kind }: { kind: PlanningKind }) {
  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-border-subtle bg-surface px-6 py-5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-4.5">
        {PLANNING_KIND_ICON[kind]}
      </span>
      <h1 className="truncate text-title font-bold text-text">
        {PLANNING_KIND_LABEL[kind]}
      </h1>
    </header>
  );
}
