import { Bell } from 'lucide-react';
import { useState } from 'react';
import { LazyInboxPanel } from '@/features/inbox/components/LazyInboxPanel';
import { useInboxCount } from '@/features/inbox/hooks/use-inbox-count';
import { inboxBadgeText } from '@/features/inbox/lib/inbox-badge';
import { IconButton, Popover } from '@/ui';

const BELL_LABEL = '나에게 온 요청';

/** 상단 바 종(G01) + 미해결 수 배지(0이면 없음) + C17 팝오버 */
export function InboxBell({ ws }: { ws: string }) {
  const open = useInboxCount(ws);
  const [active, setActive] = useState(false);
  const badge = inboxBadgeText(open);
  return (
    <Popover
      role="dialog"
      label={BELL_LABEL}
      onOpen={() => setActive(true)}
      trigger={(trigger) => (
        <span className="relative flex">
          <IconButton
            variant="ghost"
            size="sm"
            label={badge ? `${BELL_LABEL} ${open}건` : BELL_LABEL}
            icon={<Bell />}
            {...trigger}
          />
          {badge && (
            <span
              aria-hidden
              data-testid="inbox-badge"
              className="pointer-events-none absolute -top-1 left-4.25 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-surface bg-accent px-1 text-tiny font-medium text-text-inverse"
            >
              {badge}
            </span>
          )}
        </span>
      )}
    >
      {(close) =>
        active && <LazyInboxPanel ws={ws} open={open} close={close} />
      }
    </Popover>
  );
}
