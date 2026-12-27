import { QA_INCIDENT_TYPE_LABEL, type QaIncident } from '@polaris/schema';
import { Ellipsis, Siren, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { IncidentExportFormat } from '@/features/qa/lib/incident-labels';
import { Avatar, IconButton, Menu, MenuItem } from '@/ui';

const MORE_LABEL = '문서 더보기';

export interface QaIncidentHeaderProps {
  item: QaIncident;
  exporting: boolean;
  onExport: (format: IncidentExportFormat) => void;
  /** 함께 보는 팀원 */
  presence?: ReactNode;
}

/** 장애 리포트 상단 바, 타입 이름, 더보기 메뉴, 번호와 작성자 */
export function QaIncidentHeader({
  item,
  exporting,
  onExport,
  presence,
}: QaIncidentHeaderProps) {
  return (
    <header className="shrink-0 border-b border-border-subtle bg-surface px-6">
      <div className="flex items-center gap-3 pt-5 pb-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-4.5">
          <Siren aria-hidden />
        </span>
        <h1 className="flex-1 text-title font-bold whitespace-nowrap text-text">
          {QA_INCIDENT_TYPE_LABEL[item.type]}
        </h1>
        {presence}
        <Menu
          label={MORE_LABEL}
          trigger={(props) => (
            <IconButton label={MORE_LABEL} icon={<Ellipsis />} {...props} />
          )}
        >
          <MenuItem
            disabled={exporting}
            onSelect={() => onExport(IncidentExportFormat.Word)}
          >
            Word로 내보내기
          </MenuItem>
          <MenuItem
            disabled={exporting}
            onSelect={() => onExport(IncidentExportFormat.Pdf)}
          >
            PDF로 내보내기
          </MenuItem>
        </Menu>
      </div>
      <div className="flex items-center gap-3 pb-5 text-body-sm">
        <span className="text-text-secondary">{item.key}</span>
        <span className="flex h-7.5 max-w-60 items-center gap-1.5 rounded-full border border-border px-2.5 text-text">
          <User aria-hidden className="size-4 shrink-0 text-icon-subtle" />
          <span className="shrink-0 font-medium">작성자</span>
          <Avatar aria-hidden name={item.createdBy.name} size={20} />
          <span className="truncate">{item.createdBy.name}</span>
        </span>
      </div>
    </header>
  );
}
