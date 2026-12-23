import type { MyAgentGrantSummary } from '@polaris/schema';
import { Badge, Button, EmptyRow, SettingsTable, type TableColumn } from '@/ui';
import { AGENT_SCOPE_META } from '@/shared/agent-scopes';
import { relativeTimeLabel } from '@/shared/time';

const ISO_DATE_LENGTH = 10;

const COLUMNS: TableColumn[] = [
  { label: '이름' },
  { label: '팀 · 프로젝트', width: 'w-40' },
  { label: '권한', width: 'w-44' },
  { label: '만료일', width: 'w-28' },
  { label: '마지막 사용', width: 'w-28' },
  { label: '', width: 'w-20' },
];

export interface PatViewProps {
  grants: MyAgentGrantSummary[];
  now: Date;
  busy?: boolean;
  onCreateClick: () => void;
  onRevoke: (grantId: string) => void;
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

function PatRow({
  grant,
  now,
  busy,
  onRevoke,
}: {
  grant: MyAgentGrantSummary;
  now: Date;
  busy?: boolean;
  onRevoke: (grantId: string) => void;
}) {
  return (
    <tr>
      <td className="font-medium text-text">{grant.name}</td>
      <td className="text-text-secondary">{projectScopeLabel(grant)}</td>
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
        {grant.expiresAt.slice(0, ISO_DATE_LENGTH)}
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
          폐기
        </Button>
      </td>
    </tr>
  );
}

/** F02 고급 (PAT): 개인 토큰 목록 · 만들기 · 폐기 */
export function PatView({
  grants,
  now,
  busy,
  onCreateClick,
  onRevoke,
}: PatViewProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-h3 font-semibold text-text">개인 토큰 (PAT)</h2>
          <p className="text-body-sm text-text-secondary">
            OAuth를 지원하지 않는 환경이나 CLI 자동화에서 사용하는 토큰입니다.
          </p>
        </div>
        <Button onClick={onCreateClick}>토큰 만들기</Button>
      </div>
      <SettingsTable label="개인 토큰" columns={COLUMNS}>
        {grants.length === 0 ? (
          <EmptyRow span={COLUMNS.length}>발급된 토큰이 없습니다.</EmptyRow>
        ) : (
          grants.map((grant) => (
            <PatRow
              key={grant.id}
              grant={grant}
              now={now}
              busy={busy}
              onRevoke={onRevoke}
            />
          ))
        )}
      </SettingsTable>
    </div>
  );
}
