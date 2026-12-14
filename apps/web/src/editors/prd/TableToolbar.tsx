import { addColumnAfter, addRowAfter } from 'prosemirror-tables';
import type { EditorView } from 'prosemirror-view';
import type { OverlayBox } from '@/editors/prd/overlay-position';
import { Button } from '@/ui';

const TOOLBAR_GAP = 4;

export interface TableToolbarProps {
  view: EditorView;
  /** 표 상자(편집기 기준). 그 아래에 둔다 */
  box: OverlayBox;
}

/** 표 행 · 열 추가(PRD+3, R-6): 커서가 표 안에 있으면 표 아래에 보인다. 커서가 있는 칸 다음에 더한다 */
export function TableToolbar({ view, box }: TableToolbarProps) {
  const run = (command: typeof addRowAfter) => {
    command(view.state, view.dispatch);
    view.focus();
  };
  return (
    <div
      role="toolbar"
      aria-label="표 편집"
      style={{ top: box.bottom + TOOLBAR_GAP, left: box.left }}
      className="absolute z-10 flex gap-1"
      onMouseDown={(event) => event.preventDefault()}
    >
      <Button size="sm" variant="secondary" onClick={() => run(addRowAfter)}>
        ＋ 행 추가
      </Button>
      <Button size="sm" variant="secondary" onClick={() => run(addColumnAfter)}>
        ＋ 열 추가
      </Button>
    </div>
  );
}
