import {
  qaBugKey,
  type QaIncidentBug,
  qaIncidentBugText,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { BUG_CHIP_LINK_CLASS } from '@/features/qa/components/QaBugLinkChip';
import { useIncidentBugList } from '@/features/qa/hooks/use-qa-incident-bugs';
import { Button, cx } from '@/ui';

export interface QaIncidentBugLinksProps {
  ws: string;
  projectKey: string;
  bugs: readonly QaIncidentBug[];
  /** 연결 빼기, 읽기 전용이면 없음 */
  onRemove?: (bugId: string) => void;
}

/** 연결한 버그 리포트, 누르면 상세로 이동 */
export function QaIncidentBugLinks({
  ws,
  projectKey,
  bugs,
  onRemove,
}: QaIncidentBugLinksProps) {
  const { named } = useIncidentBugList(ws, projectKey, bugs.length > 0);
  if (bugs.length === 0) {
    return null;
  }
  return (
    <ul aria-label="연결한 버그 리포트" className="flex flex-col gap-1">
      {named(bugs).map((bug) => {
        const text = qaIncidentBugText(bug);
        return (
          <li key={bug.bugId} className="flex min-w-0 items-center gap-1">
            <Link
              to="/w/$ws/p/$projectKey/qa/bugs/$bugKey"
              params={{ ws, projectKey, bugKey: qaBugKey(bug.seq) }}
              className={cx(BUG_CHIP_LINK_CLASS, 'min-w-0 truncate')}
            >
              {text}
            </Link>
            {onRemove && (
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0"
                aria-label={`${text} 빼기`}
                onClick={() => onRemove(bug.bugId)}
              >
                빼기
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
