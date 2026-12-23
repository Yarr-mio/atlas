import type { VersionStatus } from '@polaris/schema';
import { Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';
import { PLANNING_KIND_ICON, PLANNING_KIND_LABEL } from '@/features/app-shell';
import type { PlanningKind } from '@/features/app-shell';
import { DocVersionLine } from '@/features/planning-document/components/DocVersionLine';
import { ExportFormat } from '@/features/planning-document/lib/export-file-name';
import { canTagNewVersion, versionLabelText } from '@/features/versions';
import { Button, cx, IconButton, Menu, MenuItem } from '@/ui';

const MORE_LABEL = '문서 더보기';
/** Word 내보내기는 PRD만(C-4) */
const WORD_EXPORT_KIND: PlanningKind = 'prd';

function noop() {}

/**
 * 문서 더보기 `⋯`(C-4 · 구현 색인 G04): `Word로 내보내기`(PRD만) · `PDF로 내보내기`(PRD-14) · `버전`(C13).
 * 내보내기는 문서 내용을 받은 뒤 켜지고, 내보내는 동안 꺼진다
 */
function MoreMenu({
  kind,
  onExport,
  onOpenVersions,
}: {
  kind: PlanningKind;
  onExport: ((format: ExportFormat) => void) | undefined;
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
        <MenuItem
          disabled={onExport === undefined}
          onSelect={() => onExport?.(ExportFormat.Word)}
        >
          Word로 내보내기
        </MenuItem>
      )}
      <MenuItem
        disabled={onExport === undefined}
        onSelect={() => onExport?.(ExportFormat.Pdf)}
      >
        PDF로 내보내기
      </MenuItem>
      <MenuItem
        disabled={onOpenVersions === undefined}
        onSelect={onOpenVersions ?? noop}
      >
        버전
      </MenuItem>
    </Menu>
  );
}

/**
 * 기획 문서 머리(DS-8 · Atlas/DocHeader). 1줄: 문서 아이콘 타일 · 종류 이름 · `⋯` · Primary `새 버전`(CD-12).
 * 2줄: 버전 표시(CD-11, 태그가 없으면 숨김) · 기획 담당(CD-2, 태그가 없어도 보임). 둘 다 없으면 줄을 숨긴다.
 * 버전 상태를 받기 전에는 `새 버전` · `버전`을 꺼 둔다
 */
export function DocHeader({
  kind,
  version,
  onNewVersion,
  onOpenVersions,
  onExport,
  owner,
  children,
}: {
  kind: PlanningKind;
  version?: VersionStatus | undefined;
  /** 새 버전 창(C13-1)을 연다 */
  onNewVersion?: () => void;
  /** 버전 목록 창(C13)을 연다 */
  onOpenVersions?: () => void;
  /** 지금 문서를 그 형식 파일로 내려받는다(PRD-14). 없으면 내보내기가 꺼져 있다 */
  onExport?: ((format: ExportFormat) => void) | undefined;
  /** 2줄의 기획 담당 알약 */
  owner?: ReactNode;
  /** 머리 아래 줄(예: 화면 설계 보기 탭, C-3) */
  children?: ReactNode;
}) {
  const versionText = version ? versionLabelText(version) : null;
  const hasMeta = versionText !== null || owner !== undefined;
  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-6">
      <div
        className={cx(
          'flex items-center gap-3 pt-5',
          hasMeta ? 'pb-3' : 'pb-5',
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-4.5">
          {PLANNING_KIND_ICON[kind]}
        </span>
        <h1 className="flex-1 text-title font-bold whitespace-nowrap text-text">
          {PLANNING_KIND_LABEL[kind]}
        </h1>
        <MoreMenu
          kind={kind}
          onExport={onExport}
          onOpenVersions={version && onOpenVersions}
        />
        <Button
          disabled={!version || !canTagNewVersion(version)}
          onClick={onNewVersion}
        >
          새 버전
        </Button>
      </div>
      {hasMeta && (
        <div className="flex min-h-7.5 items-center gap-6 pb-5 box-content">
          {versionText !== null && (
            <DocVersionLine
              text={versionText}
              approved={version?.currentApproved ?? false}
            />
          )}
          {owner}
        </div>
      )}
      {children}
    </header>
  );
}
