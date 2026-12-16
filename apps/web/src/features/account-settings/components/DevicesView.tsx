import type { DeviceSession } from '@polaris/schema';
import { Badge, Button } from '@/ui';
import { describeDevice } from '@/features/account-settings/lib/device-label';
import { relativeTimeLabel } from '@/shared/time';

export interface DevicesViewProps {
  sessions: DeviceSession[];
  now: Date;
  busy?: boolean;
  onRevoke: (sessionId: string) => void;
  onRevokeOthers: () => void;
}

interface DeviceRowProps {
  session: DeviceSession;
  now: Date;
  busy?: boolean;
  onRevoke: (sessionId: string) => void;
}

function DeviceRow({ session, now, busy, onRevoke }: DeviceRowProps) {
  return (
    <tr className="border-b border-border-subtle text-body last:border-b-0">
      <td className="px-4 py-3 font-medium text-text">
        <span className="inline-flex items-center gap-2">
          {describeDevice(session.userAgent)}
          {session.current && <Badge tone="info">이 기기</Badge>}
        </span>
      </td>
      <td className="px-4 py-3 text-text-secondary">
        {relativeTimeLabel(session.lastSeenAt, now)}
      </td>
      <td className="px-4 py-3">
        {!session.current && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => onRevoke(session.id)}
          >
            로그아웃
          </Button>
        )}
      </td>
    </tr>
  );
}

/** F03 로그인 기기: 지금 기기는 "이 기기" 배지, 다른 기기만 로그아웃 */
export function DevicesView({
  sessions,
  now,
  busy,
  onRevoke,
  onRevokeOthers,
}: DevicesViewProps) {
  const hasOthers = sessions.some((s) => !s.current);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-semibold text-text">로그인 기기</h2>
        <Button
          variant="secondary"
          disabled={!hasOthers || busy}
          onClick={onRevokeOthers}
        >
          다른 모든 기기에서 로그아웃
        </Button>
      </div>
      <table className="w-full overflow-hidden rounded-card border border-border bg-surface text-left">
        <thead className="border-b border-border text-caption text-text-tertiary">
          <tr>
            <th className="px-4 py-2.5 font-normal">기기</th>
            <th className="w-60 px-4 py-2.5 font-normal">마지막 사용</th>
            <th className="w-28 px-4 py-2.5">
              <span className="sr-only">동작</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((session) => (
            <DeviceRow
              key={session.id}
              session={session}
              now={now}
              busy={busy}
              onRevoke={onRevoke}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
