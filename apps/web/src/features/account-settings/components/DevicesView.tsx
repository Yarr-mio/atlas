import type { DeviceSession } from '@polaris/schema';
import { Badge, Button, SettingsTable, type TableColumn } from '@/ui';
import { describeDevice } from '@/features/account-settings/lib/device-label';
import { relativeTimeLabel } from '@/shared/time';

/** 피그마 F03 너비: 기기 남는 폭 · 마지막 사용 160 · 동작 140 */
const COLUMNS: TableColumn[] = [
  { label: '기기' },
  { label: '마지막 사용', width: 'w-40' },
  { label: '', width: 'w-35' },
];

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
    <tr>
      <td className="font-medium text-text">
        <span className="inline-flex items-center gap-2">
          {describeDevice(session.userAgent)}
          {session.current && <Badge tone="info">이 기기</Badge>}
        </span>
      </td>
      <td className="text-text-secondary">
        {relativeTimeLabel(session.lastSeenAt, now)}
      </td>
      <td>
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
      <SettingsTable label="로그인 기기" columns={COLUMNS}>
        {sessions.map((session) => (
          <DeviceRow
            key={session.id}
            session={session}
            now={now}
            busy={busy}
            onRevoke={onRevoke}
          />
        ))}
      </SettingsTable>
    </div>
  );
}
