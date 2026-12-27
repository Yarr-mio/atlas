import { GitHubConnectResult } from '@polaris/schema';
import { X } from 'lucide-react';
import { CONNECT_RESULT_MESSAGE } from '@/features/dev-docs/github-app/lib/connect-result';
import { cx, IconButton } from '@/ui';

const NOT_A_PROBLEM: ReadonlySet<GitHubConnectResult> = new Set([
  GitHubConnectResult.enum.connected,
  GitHubConnectResult.enum.requested,
]);

export interface ConnectResultNoticeProps {
  result: GitHubConnectResult;
  onDismiss: () => void;
}

/** GitHub에서 돌아온 결과 한 줄(F09) */
export function ConnectResultNotice({
  result,
  onDismiss,
}: ConnectResultNoticeProps) {
  const fine = NOT_A_PROBLEM.has(result);
  return (
    <div
      role={fine ? 'status' : 'alert'}
      className={cx(
        'flex items-center justify-between gap-2 rounded-control px-3 py-1.5 text-body-sm',
        fine
          ? 'bg-status-success-bg text-status-success-fg'
          : 'bg-status-danger-bg text-status-danger-fg',
      )}
    >
      <span>{CONNECT_RESULT_MESSAGE[result]}</span>
      <IconButton
        label="알림 닫기"
        icon={<X aria-hidden />}
        variant="ghost"
        size="sm"
        onClick={onDismiss}
      />
    </div>
  );
}
