import type { AuditEntry } from '@polaris/schema';
import { useCallback } from 'react';
import { Avatar } from '@/ui';
import { workspaceApi } from '@/features/workspace-settings/api';
import {
  auditActionLabel,
  auditTime,
} from '@/features/workspace-settings/format';
import {
  EmptyRow,
  SettingsTable,
} from '@/features/workspace-settings/SettingsTable';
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
  const load = useCallback(() => workspaceApi.auditLogs(ws), [ws]);
  const logs = useResource(load);
  return <AuditTable items={logs.data?.items ?? []} />;
}
