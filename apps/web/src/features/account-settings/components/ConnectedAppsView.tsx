import type { MyAgentGrantSummary } from '@polaris/schema';
import { Badge, Button, EmptyRow, SettingsTable, type TableColumn } from '@/ui';
import { McpConnectGuideCard } from '@/features/account-settings/components/McpConnectGuideCard';
import { AGENT_SCOPE_META } from '@/shared/agent-scopes';
import { relativeTimeLabel } from '@/shared/time';

const COLUMNS: TableColumn[] = [
  { label: '앱' },
  { label: '팀 · 프로젝트', width: 'w-44' },
  { label: '권한', width: 'w-52' },
  { label: '마지막 사용', width: 'w-28' },
  { label: '', width: 'w-24' },
];

export interface ConnectedAppsViewProps {
  grants: MyAgentGrantSummary[];
  now: Date;
  busy?: boolean;
  onRevoke: (grantId: string) => void;
  onOpenPat?: () => void;
}

function projectScopeLabel(grant: MyAgentGrantSummary): string {
  if (grant.projectIds.length === 0) {
    return `${grant.workspace.name} · 전체`;
  }
  const keys =
    grant.projects.length > 0
      ? grant.projects.map((p) => p.key).join(', ')
      : `${grant.projectIds.length}개 프로젝트`;
  return `${grant.workspace.name} · ${keys}`;
}

/** F01 연결된 앱: OAuth 2.1로 연결한 외부 AI 앱 목록과 연결 해제 */
export function ConnectedAppsView({
  grants,
  now,
  busy,
  onRevoke,
  onOpenPat,
}: ConnectedAppsViewProps) {
  return (
    <div className="flex flex-col gap-5">
      <McpConnectGuideCard onOpenPat={onOpenPat} />
      <div className="flex flex-col gap-1">
        <h2 className="text-h3 font-semibold text-text">연결된 앱</h2>
        <p className="text-body-sm text-text-secondary">
          OAuth 2.1로 내 계정에 연결된 외부 AI 클라이언트입니다. 연결을 해제하면
          해당 앱의 토큰이 즉시 만료됩니다.
        </p>
      </div>
      <SettingsTable label="연결된 앱" columns={COLUMNS}>
        {grants.length === 0 ? (
          <EmptyRow span={COLUMNS.length}>연결된 앱이 없습니다.</EmptyRow>
        ) : (
          grants.map((grant) => (
            <tr key={grant.id}>
              <td className="font-medium text-text">
                {grant.clientName ?? grant.name}
              </td>
              <td className="text-text-secondary">
                {projectScopeLabel(grant)}
              </td>
              <td>
                <div className="flex flex-wrap gap-1">
                  {grant.scopes.map((scope) => (
                    <Badge key={scope} tone={AGENT_SCOPE_META[scope].tone}>
                      {AGENT_SCOPE_META[scope].label}
                    </Badge>
                  ))}
                </div>
              </td>
              <td className="text-text-secondary">
                {grant.lastUsedAt
                  ? relativeTimeLabel(grant.lastUsedAt, now)
                  : '사용 기록 없음'}
              </td>
              <td className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => onRevoke(grant.id)}
                >
                  연결 해제
                </Button>
              </td>
            </tr>
          ))
        )}
      </SettingsTable>
    </div>
  );
}
