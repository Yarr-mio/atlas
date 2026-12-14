import { selectPrdInfo, setPrdInfo } from '@polaris/doc-model';
import { PRD_INFO_LABELS, type PrdInfoField } from '@polaris/schema';
import type * as Y from 'yjs';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

/** 표 모양(C01 · C21): 3줄, 마지막 줄의 대상 플랫폼은 남은 칸을 모두 쓴다 */
const INFO_ROWS: readonly (readonly PrdInfoField[])[] = [
  ['docName', 'docNumber', 'version'],
  ['author', 'writtenOn', 'reviewer'],
  ['product', 'platform'],
];
const FULL_ROW_CELLS = 3;
const CELLS_PER_FIELD = 2;
const EMPTY_HINT = '입력';

export interface PrdInfoTableProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

/** 문서 정보 표 8칸(PRD-2). 입력은 즉시 문서에 들어가고 ⌘Z로 되돌린다 */
export function PrdInfoTable({ doc, undoOrigin }: PrdInfoTableProps) {
  const info = useDocSelector(doc, selectPrdInfo);
  return (
    <table className="w-full table-fixed border-collapse overflow-hidden rounded-control border border-border text-body-sm">
      <caption className="sr-only">문서 정보</caption>
      <tbody>
        {INFO_ROWS.map((fields) => (
          <tr
            key={fields.join()}
            className="border-b border-border last:border-b-0"
          >
            {fields.map((field, index) => {
              const last = index === fields.length - 1;
              const span =
                last && fields.length < FULL_ROW_CELLS
                  ? (FULL_ROW_CELLS - index) * CELLS_PER_FIELD - 1
                  : 1;
              return [
                <th
                  key={`${field}-label`}
                  scope="row"
                  className="w-24 border-r border-border bg-surface-subtle px-3 py-2 text-center font-medium text-text-secondary"
                >
                  {PRD_INFO_LABELS[field]}
                </th>,
                <td
                  key={`${field}-value`}
                  colSpan={span}
                  className="border-r border-border px-3 py-1 last:border-r-0"
                >
                  <input
                    aria-label={PRD_INFO_LABELS[field]}
                    className="h-7 w-full bg-transparent text-text outline-none placeholder:text-text-placeholder"
                    placeholder={EMPTY_HINT}
                    value={info[field]}
                    onChange={(event) =>
                      setPrdInfo(doc, field, event.target.value, undoOrigin)
                    }
                  />
                </td>,
              ];
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
