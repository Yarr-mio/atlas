import { selectPrdInfo, setPrdInfo } from '@polaris/doc-model';
import { PRD_INFO_LABELS, type PrdInfoField } from '@polaris/schema';
import type * as Y from 'yjs';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

/** 표 모양(C01 · C21): 같은 폭 6칸 × 3줄, 셋째 줄의 제품명 · 대상 플랫폼 값은 두 칸씩 쓴다 */
const INFO_ROWS: readonly (readonly PrdInfoField[])[] = [
  ['docName', 'docNumber', 'version'],
  ['author', 'writtenOn', 'reviewer'],
  ['product', 'platform'],
];
const FIELDS_PER_ROW = 3;
const CELLS_PER_FIELD = 2;
const COLUMNS = FIELDS_PER_ROW * CELLS_PER_FIELD;
const LABEL_CELLS = 1;
const EMPTY_HINT = '입력';

/** 한 줄의 칸 수를 채우도록 값 칸이 차지할 칸 수 */
function valueSpan(fieldsInRow: number): number {
  return COLUMNS / fieldsInRow - LABEL_CELLS;
}

export interface PrdInfoTableProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

/** 문서 정보 표 8칸(PRD-2). 입력은 즉시 문서에 들어가고 ⌘Z로 되돌린다 */
export function PrdInfoTable({ doc, undoOrigin }: PrdInfoTableProps) {
  const info = useDocSelector(doc, selectPrdInfo);
  return (
    <div className="relative overflow-hidden rounded-control border border-border">
      <table className="w-full table-fixed border-collapse text-body-sm">
        <caption className="sr-only">문서 정보</caption>
        <tbody>
          {INFO_ROWS.map((fields) => (
            <tr
              key={fields.join()}
              className="border-b border-border last:border-b-0"
            >
              {fields.map((field) => [
                <th
                  key={`${field}-label`}
                  scope="row"
                  className="border-r border-border bg-surface-subtle px-3 py-2.5 text-center font-medium text-text-secondary"
                >
                  {PRD_INFO_LABELS[field]}
                </th>,
                <td
                  key={`${field}-value`}
                  colSpan={valueSpan(fields.length)}
                  className="border-r border-border px-3 py-2.5 last:border-r-0"
                >
                  <input
                    aria-label={PRD_INFO_LABELS[field]}
                    className="block h-5 w-full bg-transparent text-text outline-none placeholder:text-text-placeholder"
                    placeholder={EMPTY_HINT}
                    value={info[field]}
                    onChange={(event) =>
                      setPrdInfo(doc, field, event.target.value, undoOrigin)
                    }
                  />
                </td>,
              ])}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
