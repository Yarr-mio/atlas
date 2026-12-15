import { Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';
import { PLANNING_KIND_ICON, PLANNING_KIND_LABEL } from '@/features/app-shell';
import type { PlanningKind } from '@/features/app-shell';
import { IconButton, Menu, MenuItem, MenuSeparator } from '@/ui';

const MORE_LABEL = '문서 더보기';
/** Word 내보내기는 PRD만(C-4) */
const WORD_EXPORT_KIND: PlanningKind = 'prd';
/** 꺼진 항목이 왜 꺼졌는지 메뉴 안에 보인다(R-6). 내보내기 W10 · 버전 W09 */
const PENDING_NOTE = '내보내기 · 버전은 아직 준비 중입니다.';

function noop() {}

/** 문서 더보기 `⋯`(C-4 · 구현 색인 G04): 항목은 그 웨이브까지 꺼 둔다 */
function MoreMenu({ kind }: { kind: PlanningKind }) {
  return (
    <Menu
      label={MORE_LABEL}
      trigger={(props) => (
        <IconButton label={MORE_LABEL} icon={<Ellipsis />} {...props} />
      )}
    >
      {kind === WORD_EXPORT_KIND && (
        <MenuItem disabled onSelect={noop}>
          Word로 내보내기
        </MenuItem>
      )}
      <MenuItem disabled onSelect={noop}>
        PDF로 내보내기
      </MenuItem>
      <MenuItem disabled onSelect={noop}>
        버전
      </MenuItem>
      <MenuSeparator />
      <p className="px-2 py-1 text-caption text-text-tertiary">
        {PENDING_NOTE}
      </p>
    </Menu>
  );
}

/**
 * 기획 문서 머리(DS-8 · Atlas/DocHeader) 1줄: 문서 아이콘 타일 · 종류 이름 · `⋯`.
 * 버전 · 승인 배지(W09) · 담당(W12) · `새 버전`은 그 웨이브에서 붙인다
 */
export function DocHeader({
  kind,
  children,
}: {
  kind: PlanningKind;
  /** 머리 아래 줄(예: 화면 설계 보기 탭, C-3) */
  children?: ReactNode;
}) {
  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-6">
      <div className="flex items-center gap-3 py-5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-4.5">
          {PLANNING_KIND_ICON[kind]}
        </span>
        <h1 className="min-w-0 flex-1 truncate text-title font-bold text-text">
          {PLANNING_KIND_LABEL[kind]}
        </h1>
        <MoreMenu kind={kind} />
      </div>
      {children}
    </header>
  );
}
