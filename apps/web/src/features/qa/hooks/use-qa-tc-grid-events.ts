import type { QaTcContent } from '@polaris/schema';
import {
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import {
  planPaste,
  type QaTcPastePlan,
} from '@/features/qa/lib/qa-tc-clipboard';
import { QA_TC_MENTION_CLIPBOARD } from '@/features/qa/lib/qa-tc-mention';
import {
  mentionCopy,
  pasteMatrix,
} from '@/features/qa/lib/qa-tc-mention-clipboard';
import {
  handleEditingKey,
  handleFillKey,
  handleSelectionKey,
  cellElementOf,
  listboxOpen,
  pointOf,
  samePoint,
  type QaTcKeyActions,
  type QaTcKeyState,
} from '@/features/qa/lib/qa-tc-key-actions';
import {
  rangeBounds,
  singleRange,
  type QaTcPoint,
  type QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';
import {
  isClearKey,
  QaTcUndoAction,
  undoShortcut,
  type QaTcUndoAction as UndoKind,
} from '@/features/qa/lib/qa-tc-shortcuts';
import { isComposingKey } from '@/shared/composing-key';
import type { UndoOrigin } from '@/shared/undo';
import { managerOf } from '@/shared/undo/undo-steps';

const LIST_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Enter', 'Escape']);

const OPEN_LIST = '[data-qa-tc-mention-open], [data-qa-tc-slash-open]';

export interface LatestState extends QaTcKeyState {
  content: QaTcContent;
}

interface EventOptions {
  latest: RefObject<LatestState>;
  keyActions: QaTcKeyActions;
  origin: UndoOrigin;
  apply: (plan: QaTcPastePlan) => void;
  setEditing: (point: QaTcPoint | null) => void;
  setRange: (update: (previous: QaTcRange | null) => QaTcRange | null) => void;
}

function runUndo(action: UndoKind, readOnly: boolean, origin: UndoOrigin) {
  const manager = readOnly ? undefined : managerOf(origin);
  if (action === QaTcUndoAction.Undo) {
    manager?.undo();
  } else {
    manager?.redo();
  }
}

function gridPoint(
  event: KeyboardEvent,
  state: QaTcKeyState,
): QaTcPoint | null {
  if (event.target !== event.currentTarget || !state.range) {
    return null;
  }
  return state.range.focus;
}

function clipboardPoint(event: ClipboardEvent, state: LatestState) {
  return (
    pointOf(event.target) ??
    (event.target === event.currentTarget ? (state.range?.focus ?? null) : null)
  );
}

function focusClickedCell(event: MouseEvent) {
  if (
    event.target instanceof Element &&
    event.target.closest('input, textarea, button, [role="combobox"]')
  ) {
    return;
  }
  const field = cellElementOf(event.target)?.querySelector<HTMLElement>(
    'input, textarea, button',
  );
  if (field) {
    event.preventDefault();
    field.focus({ preventScroll: true });
  }
}

function singleCellRange(range: QaTcRange | null): boolean {
  if (!range) {
    return true;
  }
  const bounds = rangeBounds(range);
  return bounds.top === bounds.bottom && bounds.left === bounds.right;
}

function textFieldClear(event: KeyboardEvent, state: QaTcKeyState): boolean {
  if (!isClearKey(event.key) || !singleCellRange(state.range)) {
    return false;
  }
  return (
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLTextAreaElement
  );
}

function routeCellKey(
  event: KeyboardEvent,
  point: QaTcPoint,
  state: QaTcKeyState,
  keyActions: QaTcKeyActions,
) {
  if (samePoint(state.editing, point)) {
    handleEditingKey(event, point, keyActions);
    return;
  }
  if (textFieldClear(event, state)) {
    if (!state.readOnly) {
      keyActions.setEditing(point);
    }
    return;
  }
  handleSelectionKey(event, point, state, keyActions);
}

function cellKey(
  event: KeyboardEvent,
  state: QaTcKeyState,
  keyActions: QaTcKeyActions,
) {
  const point = pointOf(event.target) ?? gridPoint(event, state);
  if (!point || listboxOpen(event.target)) {
    return;
  }
  if (handleFillKey(event, state, keyActions)) {
    return;
  }
  if (event.metaKey || event.ctrlKey) {
    return;
  }
  routeCellKey(event, point, state, keyActions);
}

function doubleClick(event: MouseEvent, options: EventOptions) {
  const point = pointOf(event.target);
  if (point && !options.latest.current.readOnly) {
    options.setEditing(point);
  }
}

function mouseDown(event: MouseEvent, options: EventOptions) {
  focusClickedCell(event);
  const point = pointOf(event.target);
  if (!point) {
    return;
  }
  if (event.shiftKey) {
    event.preventDefault();
  }
  if (!samePoint(options.latest.current.editing, point)) {
    options.setEditing(null);
  }
  options.setRange((previous) =>
    event.shiftKey && previous
      ? { anchor: previous.anchor, focus: point }
      : singleRange(point),
  );
}

function focusCell(event: { target: EventTarget }, options: EventOptions) {
  const point = pointOf(event.target);
  if (point && !options.latest.current.range) {
    options.setRange(() => singleRange(point));
  }
}

export function useQaTcGridEvents(options: EventOptions) {
  return gridEvents(options);
}

function openListHandles(event: KeyboardEvent): boolean {
  return (
    event.target instanceof Element &&
    event.target.closest(OPEN_LIST) !== null &&
    LIST_KEYS.has(event.key)
  );
}

function copySelection(event: ClipboardEvent, current: LatestState) {
  if (clipboardPoint(event, current) && !current.editing && current.range) {
    event.preventDefault();
    const copied = mentionCopy(current.sheet, current.range);
    event.clipboardData.setData('text/plain', copied.plain);
    if (copied.hasMention) {
      event.clipboardData.setData(QA_TC_MENTION_CLIPBOARD, copied.stored);
    }
  }
}

function pasteSelection(
  event: ClipboardEvent,
  current: LatestState,
  apply: (plan: QaTcPastePlan) => void,
) {
  if (!clipboardPoint(event, current) || current.editing || !current.range) {
    return;
  }
  if (current.readOnly) {
    return;
  }
  event.preventDefault();
  const pasted = pasteMatrix(
    event.clipboardData.getData('text/plain'),
    event.clipboardData.getData(QA_TC_MENTION_CLIPBOARD),
  );
  apply(
    planPaste(current.sheet, current.range, pasted.text, () =>
      crypto.randomUUID(),
    ),
  );
}

function gridEvents(options: EventOptions) {
  const { latest, keyActions, origin, apply } = options;

  const onKeyDownCapture = (event: KeyboardEvent) => {
    if (isComposingKey(event) || openListHandles(event)) {
      return;
    }
    const undo = undoShortcut(event);
    if (undo) {
      event.preventDefault();
      event.stopPropagation();
      runUndo(undo, latest.current.readOnly, origin);
      return;
    }
    cellKey(event, latest.current, keyActions);
  };

  const onCopy = (event: ClipboardEvent) =>
    copySelection(event, latest.current);
  const onPaste = (event: ClipboardEvent) =>
    pasteSelection(event, latest.current, apply);

  const onMouseDown = (event: MouseEvent) => mouseDown(event, options);

  const onDoubleClick = (event: MouseEvent) => doubleClick(event, options);
  const onFocus = (event: { target: EventTarget }) => focusCell(event, options);

  return {
    onKeyDownCapture,
    onCopy,
    onPaste,
    onMouseDown,
    onDoubleClick,
    onFocus,
  };
}
