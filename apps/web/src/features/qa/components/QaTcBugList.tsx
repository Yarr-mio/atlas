import { QaBugStatus } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { useProject } from '@/features/project';
import { QaBugTitle } from '@/features/qa/components/QaBugTitle';
import { useQaBugs } from '@/features/qa/hooks/use-qa-bugs';
import {
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
} from '@/features/qa/lib/bug-labels';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const LOAD_FAILED = '버그 리포트를 불러오지 못했습니다.';

/** 이 TC에 등록된 버그 리포트, 누르면 상세로 이동, 작성 중은 제외 */
export function QaTcBugList({
  ws,
  projectKey,
  rowId,
}: {
  ws: string;
  projectKey: string;
  rowId: string;
}) {
  const project = useProject(ws, projectKey);
  const list = useQaBugs(ws, projectKey, project.data?.id, { tcRowId: rowId });
  const items = (list.data?.items ?? []).filter(
    (item) => item.status !== QaBugStatus.enum.drafting,
  );
  if (items.length === 0 && !list.isError) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2 px-4 py-3">
      <h3 className="text-caption font-medium text-text-secondary">
        버그 리포트
      </h3>
      {list.isError && (
        <p className="text-body-sm text-text-danger">{LOAD_FAILED}</p>
      )}
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              to="/w/$ws/p/$projectKey/qa/bugs/$bugKey"
              params={{ ws, projectKey, bugKey: item.key }}
              className={cx(
                'flex h-9 items-center gap-2 rounded-control border border-border-subtle px-3 hover:bg-surface-hover',
                FOCUS_RING,
              )}
            >
              <span className="shrink-0 text-caption text-text-tertiary">
                {item.key}
              </span>
              <QaBugTitle item={item} className="min-w-0 flex-1" />
              <Badge tone={QA_BUG_STATUS_TONE[item.status]}>
                {QA_BUG_STATUS_LABEL[item.status]}
              </Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
