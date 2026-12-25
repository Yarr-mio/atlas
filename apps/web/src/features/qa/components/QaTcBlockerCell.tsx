import type { QaTcRow } from '@polaris/schema';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import { QA_TC_CELL } from '@/features/qa/components/qa-tc-grid-style';
import { QA_EMPTY_LABEL } from '@/features/qa/lib/labels';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const BLOCKER_LABEL = '차단';

/** 배포 차단 표시, 누르면 켜고 끔, 셀 선택과 복사 범위에는 넣지 않음 */
export function QaTcBlockerCell({
  row,
  index,
  ctx,
}: {
  row: QaTcRow;
  index: number;
  ctx: QaTcGridContext;
}) {
  const blocker = row.blocker === true;
  const mark = blocker ? (
    <Badge tone="danger">{BLOCKER_LABEL}</Badge>
  ) : (
    <span className="text-text-tertiary">{QA_EMPTY_LABEL}</span>
  );
  return (
    <td className={QA_TC_CELL}>
      {ctx.readOnly ? (
        <span className="flex h-9 items-center justify-center">{mark}</span>
      ) : (
        <button
          type="button"
          aria-label={`${index + 1}행 배포 차단`}
          aria-pressed={blocker}
          onClick={() =>
            ctx.actions.setRowBlocker(ctx.sheetId, row.id, !blocker)
          }
          className={cx(
            'flex h-9 w-full items-center justify-center hover:bg-surface-hover',
            FOCUS_RING,
          )}
        >
          {mark}
        </button>
      )}
    </td>
  );
}
