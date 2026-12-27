import type { Node, NodeType, Schema } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import {
  type BlockMenuItem,
  blockMenuItems,
  replaceParagraph,
} from '@/editors/blocks';
import { tableNodesOf } from '@/editors/prd/lib/prd-schema';

/** PRD만 `/` 메뉴에 더하는 항목(PRD-6) */
export const PrdBlockId = {
  Table: 'table',
  Image: 'image',
} as const;

/** 표(PRD+3): 머리 행 포함 3행 × 2열 */
const TABLE_BODY_ROWS = 2;
const TABLE_COLUMNS = 2;
/** 표 첫 칸 문단 안까지 들어가는 깊이(table > row > cell > paragraph) */
const TABLE_FIRST_TEXT_DEPTH = 4;

function emptyRow(row: NodeType, cell: NodeType): Node {
  const cells = Array.from({ length: TABLE_COLUMNS }, () => {
    const filled = cell.createAndFill();
    if (!filled) {
      throw new Error('빈 칸을 만들 수 없다');
    }
    return filled;
  });
  return row.create(null, cells);
}

function emptyTable(schema: Schema): Node {
  const nodes = tableNodesOf(schema);
  return nodes.table.create(null, [
    emptyRow(nodes.table_row, nodes.table_header),
    ...Array.from({ length: TABLE_BODY_ROWS }, () =>
      emptyRow(nodes.table_row, nodes.table_cell),
    ),
  ]);
}

const insertTable = replaceParagraph(emptyTable, TABLE_FIRST_TEXT_DEPTH);

/** PRD `/` 메뉴(PRD-6): 기본 항목에 표 · 이미지를 더한다. 이미지는 파일 고르는 창을 연다 */
export function prdMenuItems(
  pickImage: (view: EditorView) => void,
): BlockMenuItem[] {
  return blockMenuItems([
    {
      id: PrdBlockId.Table,
      label: '표',
      run: (view) => insertTable(view.state, view.dispatch),
    },
    { id: PrdBlockId.Image, label: '이미지', run: pickImage },
  ]);
}
