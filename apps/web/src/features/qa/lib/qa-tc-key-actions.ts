import type { KeyboardEvent } from 'react';
import type { QaTcSheet } from '@polaris/schema';
import {
  planClear,
  type QaTcPastePlan,
} from '@/features/qa/lib/qa-tc-clipboard';
import { planDuplicate } from '@/features/qa/lib/qa-tc-duplicate';
import {
  arrowMove,
  type QaTcPoint,
  type QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';
import {
  isClearKey,
  isFillShortcut,
  navigationDelta,
  QaTcKey,
  startsTyping,
} from '@/features/qa/lib/qa-tc-shortcuts';

const CELL_SELECTOR = '[data-tc-row][data-tc-col]';
export interface QaTcKeyState {
  sheet: QaTcSheet;
  range: QaTcRange | null;
  editing: QaTcPoint | null;
  readOnly: boolean;
}

export interface QaTcKeyActions {
  moveTo: (point: QaTcPoint, extend: boolean) => void;
  apply: (plan: QaTcPastePlan) => void;
  setEditing: (point: QaTcPoint | null) => void;
}

const CELL_BOX = 'td, th';

export function cellElementOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const cell = target.closest(CELL_SELECTOR);
  if (cell instanceof HTMLElement) {
    return cell;
  }
  if (target.closest('button, input, textarea')) {
    return null;
  }
  const box = target.closest(CELL_BOX);
  const inner = box?.querySelector(CELL_SELECTOR);
  return inner instanceof HTMLElement ? inner : null;
}

export function pointOf(target: EventTarget | null): QaTcPoint | null {
  const cell = cellElementOf(target);
  if (!cell) {
    return null;
  }
  return {
    row: Number(cell.dataset.tcRow),
    col: Number(cell.dataset.tcCol),
  };
}

export function samePoint(point: QaTcPoint | null, other: QaTcPoint): boolean {
  return point?.row === other.row && point.col === other.col;
}

/** 선택 상태에서 입력을 시작하면 기존 글 끝에 커서 배치 */
function enableInput(target: EventTarget) {
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement
  ) {
    target.readOnly = false;
    target.setSelectionRange(target.value.length, target.value.length);
  }
}

function selectionMove(
  event: KeyboardEvent,
  point: QaTcPoint,
  state: QaTcKeyState,
  actions: QaTcKeyActions,
): boolean {
  const move = arrowMove(event.key);
  if (move) {
    const base = state.range?.focus ?? point;
    actions.moveTo(
      { row: base.row + move.row, col: base.col + move.col },
      event.shiftKey,
    );
    return true;
  }
  const delta = navigationDelta(event);
  if (delta) {
    actions.moveTo(
      { row: point.row + delta.row, col: point.col + delta.col },
      false,
    );
    return true;
  }
  return false;
}

function selectionCommand(
  event: KeyboardEvent,
  point: QaTcPoint,
  state: QaTcKeyState,
  actions: QaTcKeyActions,
): boolean {
  if (isClearKey(event.key)) {
    if (!state.readOnly && state.range) {
      actions.apply(planClear(state.sheet, state.range));
    }
    return true;
  }
  if (event.key === QaTcKey.f2 && !state.readOnly) {
    actions.setEditing(point);
    return true;
  }
  return false;
}

function beginTyping(
  event: KeyboardEvent,
  point: QaTcPoint,
  state: QaTcKeyState,
  actions: QaTcKeyActions,
) {
  if (state.readOnly || !startsTyping(event)) {
    return;
  }
  if (event.target instanceof HTMLButtonElement) {
    actions.setEditing(point);
    return;
  }
  actions.setEditing(point);
  enableInput(event.target);
}

function appendLineBreak(target: HTMLTextAreaElement) {
  target.setSelectionRange(target.value.length, target.value.length);
  document.execCommand('insertText', false, '\n');
}

function selectionLineBreak(
  event: KeyboardEvent,
  point: QaTcPoint,
  state: QaTcKeyState,
  actions: QaTcKeyActions,
): boolean {
  if (event.key !== QaTcKey.enter || !event.shiftKey) {
    return false;
  }
  event.preventDefault();
  if (!state.readOnly && event.target instanceof HTMLTextAreaElement) {
    actions.setEditing(point);
    if (event.target.value.length < event.target.maxLength) {
      appendLineBreak(event.target);
    }
  }
  return true;
}

/** 선택 상태의 이동, 비우기, 입력 시작 */
export function handleSelectionKey(
  event: KeyboardEvent,
  point: QaTcPoint,
  state: QaTcKeyState,
  actions: QaTcKeyActions,
) {
  if (selectionLineBreak(event, point, state, actions)) {
    return;
  }
  if (selectionMove(event, point, state, actions)) {
    event.preventDefault();
    return;
  }
  if (selectionCommand(event, point, state, actions)) {
    event.preventDefault();
    return;
  }
  beginTyping(event, point, state, actions);
}

/** 입력 상태의 이동과 입력 종료 */
export function handleEditingKey(
  event: KeyboardEvent,
  point: QaTcPoint,
  actions: QaTcKeyActions,
) {
  if (event.key === QaTcKey.escape) {
    actions.setEditing(null);
    return;
  }
  const multiline = event.target instanceof HTMLTextAreaElement;
  if (event.key === QaTcKey.enter && multiline && event.shiftKey) {
    return;
  }
  const delta = navigationDelta(event);
  if (delta) {
    event.preventDefault();
    actions.moveTo(
      { row: point.row + delta.row, col: point.col + delta.col },
      false,
    );
  }
}

export function handleFillKey(
  event: KeyboardEvent,
  state: QaTcKeyState,
  actions: QaTcKeyActions,
): boolean {
  if (!isFillShortcut(event)) {
    return false;
  }
  event.preventDefault();
  if (!state.readOnly && state.range && !state.editing) {
    actions.apply(
      planDuplicate(state.sheet, state.range, () => crypto.randomUUID()),
    );
  }
  return true;
}

export function listboxOpen(target: EventTarget): boolean {
  return (
    target instanceof Element &&
    target.closest('[aria-expanded="true"]') !== null
  );
}
