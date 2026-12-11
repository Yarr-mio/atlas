import type { AuditEntry } from '@polaris/schema';
import { useCallback, useState } from 'react';
import { Avatar, Button } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api';
import {
  type AuditFilter,
  NO_AUDIT_FILTER,
} from '@/features/workspace-settings/audit-filter';
import { AuditFilterPopover } from '@/features/workspace-settings/AuditFilterPopover';
import {
  auditActionLabel,
  auditTime,
} from '@/features/workspace-settings/format';
import {
  EmptyRow,
  SettingsTable,
} from '@/features/workspace-settings/SettingsTable';
import { useAuditLog } from '@/features/workspace-settings/use-audit-log';
import { useResource } from '@/shared/use-resource';

const COLUMNS = ['시각', '사람', '동작', '대상'];
const SYSTEM_ACTOR = '시스템';

/** F07 감사 로그 표. 사람이 아닌 기록은 "시스템" */
export function AuditTable({ items }: { items: AuditEntry[] }) {
  return (
    <SettingsTable label="감사 로그" columns={COLUMNS}>
      {items.length === 0 && (
        <EmptyRow span={COLUMNS.length}>기록이 없습니다.</EmptyRow>
      )}
      {items.map((entry) => (
        <tr key={entry.id}>
          <td className="text-text-secondary">{auditTime(entry.at)}</td>
          <td>
            <span className="flex items-center gap-2 font-medium text-text">
              {entry.actorName && (
                <Avatar name={entry.actorName} size={24} aria-hidden />
              )}
              {entry.actorName ?? SYSTEM_ACTOR}
            </span>
          </td>
          <td className="text-text">{auditActionLabel(entry.action)}</td>
          <td className="text-text-secondary">{entry.targetLabel}</td>
        </tr>
      ))}
    </SettingsTable>
  );
}

export function AuditSection({ ws }: { ws: string }) {
  const [filter, setFilter] = useState<AuditFilter>(NO_AUDIT_FILTER);
  const log = useAuditLog(ws, filter);
  const loadMembers = useCallback(() => workspaceApi.members(ws), [ws]);
  const members = useResource(loadMembers);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center">
        <AuditFilterPopover
          filter={filter}
          members={members.data?.items ?? []}
          onChange={setFilter}
        />
      </div>
      <AuditTable items={log.items} />
      {log.failed && (
        <p role="alert" className="text-body-sm text-text-danger">
          감사 로그를 불러오지 못했습니다.
        </p>
      )}
      {log.hasMore && (
        <Button
          variant="secondary"
          size="sm"
          className="self-center"
          disabled={log.loadingMore}
          onClick={log.loadMore}
        >
          더 보기
        </Button>
      )}
    </div>
  );
}
