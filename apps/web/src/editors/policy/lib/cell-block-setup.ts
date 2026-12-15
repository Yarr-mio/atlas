import { keymap } from 'prosemirror-keymap';
import {
  type BlockEditorSetup,
  blockMenuItems,
  blockSchema,
  emptyDocHint,
} from '@/editors/blocks';
import { CELL_PLACEHOLDER } from '@/editors/policy/lib/policy-config';

/** 셀 `/` 메뉴(POL-21): PRD 메뉴에서 이미지 · 표를 뺀 기본 항목 */
export const CELL_MENU_ITEMS = blockMenuItems();

/**
 * 셀 블록 편집기 설정: 기본 스키마, 빈 셀에만 안내(글을 쓰면 아래 빈 줄에 안내 없음).
 * Esc는 열린 `/` 메뉴가 먼저 받고, 메뉴가 없을 때만 편집을 끝낸다
 */
export function createCellSetup(onEscape: () => void): BlockEditorSetup {
  return {
    schema: blockSchema,
    hintsOf: (doc) => {
      const spot = emptyDocHint(doc, CELL_PLACEHOLDER);
      return spot ? [spot] : [];
    },
    plugins: [
      keymap({
        Escape: () => {
          onEscape();
          return true;
        },
      }),
    ],
  };
}
