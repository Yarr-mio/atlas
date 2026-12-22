import { createContext, useContext } from 'react';
import {
  containsPoint,
  type QaTcPoint,
  type QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';

export interface QaTcGridKeys {
  range: QaTcRange | null;
  editing: QaTcPoint | null;
  isSelected: (point: QaTcPoint) => boolean;
  isActive: (point: QaTcPoint) => boolean;
  isEditing: (point: QaTcPoint) => boolean;
  startEditing: (point: QaTcPoint) => void;
}

const INACTIVE: QaTcGridKeys = {
  range: null,
  editing: null,
  isSelected: () => false,
  isActive: () => false,
  isEditing: () => true,
  startEditing: () => undefined,
};

export const QaTcGridKeysContext = createContext<QaTcGridKeys>(INACTIVE);

export function useQaTcCellKeys() {
  return useContext(QaTcGridKeysContext);
}

export function gridKeysValue(
  range: QaTcRange | null,
  editing: QaTcPoint | null,
  startEditing: (point: QaTcPoint) => void,
): QaTcGridKeys {
  const same = (point: QaTcPoint | null | undefined, other: QaTcPoint) =>
    point?.row === other.row && point.col === other.col;
  return {
    range,
    editing,
    isSelected: (point) => containsPoint(range, point),
    isActive: (point) => same(range?.focus, point),
    isEditing: (point) => same(editing, point),
    startEditing,
  };
}

export function selectionClass(
  keys: QaTcGridKeys,
  point: QaTcPoint | undefined,
): { selected: boolean; active: boolean } {
  if (!point) {
    return { selected: false, active: false };
  }
  return { selected: keys.isSelected(point), active: keys.isActive(point) };
}
