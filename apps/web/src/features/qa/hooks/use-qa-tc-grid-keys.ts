import { useCallback, useMemo, type RefObject } from 'react';
import { useQaTcGridState } from '@/features/qa/hooks/use-qa-tc-grid-state';
import type { QaTcContent, QaTcSheet } from '@polaris/schema';
import {
  gridKeysValue,
  type QaTcGridKeys,
} from '@/features/qa/hooks/qa-tc-grid-context';
import { useQaTcGridEvents } from '@/features/qa/hooks/use-qa-tc-grid-events';
import {
  previewProblem,
  type QaTcPastePlan,
} from '@/features/qa/lib/qa-tc-clipboard';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import {
  clampPoint,
  gridColumns,
  singleRange,
  type QaTcPoint,
} from '@/features/qa/lib/qa-tc-selection-range';
import type { UndoOrigin } from '@/shared/undo';

export { QaTcGridKeysContext } from '@/features/qa/hooks/qa-tc-grid-context';

const FOCUS_SELECTOR = 'input, textarea, button';

interface Options {
  sheet: QaTcSheet;
  content: QaTcContent;
  readOnly: boolean;
  actions: QaTcActions;
  origin: UndoOrigin;
  root: RefObject<HTMLElement | null>;
  onNotice: (message: string | null) => void;
}

function noticeOf(plan: QaTcPastePlan): string | null {
  const messages: string[] = [];
  if (plan.skippedResults > 0) {
    messages.push(
      `결과 문구를 알 수 없는 칸 ${plan.skippedResults}개는 건너뛰었습니다.`,
    );
  }
  if (plan.skippedColumns > 0) {
    messages.push(
      `표의 오른쪽 끝을 넘는 칸 ${plan.skippedColumns}개는 건너뛰었습니다.`,
    );
  }
  return messages.length > 0 ? messages.join(' ') : null;
}

function focusPoint(root: RefObject<HTMLElement | null>, point: QaTcPoint) {
  requestAnimationFrame(() => {
    const cell = root.current?.querySelector<HTMLElement>(
      `[data-tc-row="${point.row}"][data-tc-col="${point.col}"]`,
    );
    const field = cell?.querySelector<HTMLElement>(FOCUS_SELECTOR);
    (field ?? root.current)?.focus();
  });
}

export function useQaTcGridKeys(options: Options) {
  const { sheet, content, readOnly, actions, origin, root, onNotice } = options;
  const { range, editing, latest, updateRange, updateEditing } =
    useQaTcGridState({ sheet, content, readOnly });
  const cols = gridColumns(sheet).length;

  const moveTo = useCallback(
    (point: QaTcPoint, extend: boolean) => {
      const next = clampPoint(point, latest.current.sheet.rows.length, cols);
      updateRange((current) =>
        extend && current
          ? { anchor: current.anchor, focus: next }
          : singleRange(next),
      );
      updateEditing(null);
      focusPoint(root, next);
    },
    [cols, root, updateEditing, updateRange, latest],
  );

  const apply = useCallback(
    (plan: QaTcPastePlan) => {
      const current = latest.current;
      const problem =
        plan.error ?? previewProblem(current.content, current.sheet.id, plan);
      if (problem) {
        onNotice(problem);
        return;
      }
      actions.applyPlan(current.sheet.id, plan);
      onNotice(noticeOf(plan));
      if (plan.selection) {
        const selection = plan.selection;
        updateRange(() => selection);
        updateEditing(null);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => focusPoint(root, selection.anchor)),
        );
      }
    },
    [actions, onNotice, latest, root, updateEditing, updateRange],
  );

  const keyActions = useMemo(
    () => ({ moveTo, apply, setEditing: updateEditing }),
    [moveTo, apply, updateEditing],
  );
  const handlers = useQaTcGridEvents({
    latest,
    keyActions,
    origin,
    apply,
    setEditing: updateEditing,
    setRange: updateRange,
  });
  const keys = useMemo<QaTcGridKeys>(
    () => gridKeysValue(range, editing, updateEditing),
    [range, editing, updateEditing],
  );
  return { keys, handlers };
}
