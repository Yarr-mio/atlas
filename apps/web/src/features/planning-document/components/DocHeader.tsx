import type { VersionStatus } from '@polaris/schema';
import { Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';
import { PLANNING_KIND_ICON, PLANNING_KIND_LABEL } from '@/features/app-shell';
import type { PlanningKind } from '@/features/app-shell';
import { DocVersionLine } from '@/features/planning-document/components/DocVersionLine';
import { canTagNewVersion, versionLabelText } from '@/features/versions';
import { Button, cx, IconButton, Menu, MenuItem, MenuSeparator } from '@/ui';

const MORE_LABEL = '문서 더보기';
/** Word 내보내기는 PRD만(C-4) */
const WORD_EXPORT_KIND: PlanningKind = 'prd';
/** 꺼진 항목이 왜 꺼졌는지 메뉴 안에 보인다(R-6). 내보내기 W10 */
const PENDING_NOTE = '내보내기는 아직 준비 중입니다.';

function noop() {}

/** 문서 더보기 `⋯`(C-4 · 구현 색인 G04): `버전`은 버전 목록(C13)을 연다. 내보내기는 W10까지 꺼 둔다 */
function MoreMenu({
  kind,
  onOpenVersions,
}: {
  kind: PlanningKind;
  onOpenVersions: (() => void) | undefined;
}) {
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
      <MenuItem
        disabled={onOpenVersions === undefined}
        onSelect={onOpenVersions ?? noop}
      >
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
 * 기획 문서 머리(DS-8 · Atlas/DocHeader). 1줄: 문서 아이콘 타일 · 종류 이름 · `⋯` · Primary `새 버전`(CD-12).
 * 2줄: 버전 표시(CD-11, 태그가 없으면 줄을 숨김). 버전 상태를 받기 전에는 2줄을 숨기고 `새 버전` · `버전`을 꺼 둔다.
 * 승인 배지는 W09-05, 담당은 W12에서 붙인다
 */
export function DocHeader({
  kind,
  version,
  onNewVersion,
  onOpenVersions,
  children,
}: {
  kind: PlanningKind;
  version?: VersionStatus | undefined;
  /** 새 버전 창(C13-1)을 연다 */
  onNewVersion?: () => void;
  /** 버전 목록 창(C13)을 연다 */
  onOpenVersions?: () => void;
  /** 머리 아래 줄(예: 화면 설계 보기 탭, C-3) */
  children?: ReactNode;
}) {
  const versionText = version ? versionLabelText(version) : null;
  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-6">
      <div
        className={cx(
          'flex items-center gap-3 pt-5',
          versionText === null ? 'pb-5' : 'pb-2',
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-4.5">
          {PLANNING_KIND_ICON[kind]}
        </span>
        <h1 className="flex-1 text-title font-bold whitespace-nowrap text-text">
          {PLANNING_KIND_LABEL[kind]}
        </h1>
        <MoreMenu kind={kind} onOpenVersions={version && onOpenVersions} />
        <Button
          disabled={!version || !canTagNewVersion(version)}
          onClick={onNewVersion}
        >
          새 버전
        </Button>
      </div>
      {versionText !== null && (
        <div className="pb-4">
          <DocVersionLine
            text={versionText}
            approved={version?.currentApproved ?? false}
          />
        </div>
      )}
      {children}
    </header>
  );
}
