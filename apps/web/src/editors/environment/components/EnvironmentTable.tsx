import {
  addEnvironment,
  deleteFixedItem,
  type EnvironmentRowView,
  setEnvironmentOwner,
  updateEnvironment,
} from '@polaris/doc-model';
import { ENVIRONMENT_NAMES, EnvironmentItemType } from '@polaris/schema';
import {
  DocTable,
  DocTableRow,
} from '@/editors/environment/components/DocTable';
import { OwnersCell } from '@/editors/environment/components/OwnersCell';
import { TextCell } from '@/editors/environment/components/TextCell';
import { useEnvironmentContext } from '@/editors/environment/hooks/environment-context';
import { editMessage } from '@/editors/environment/lib/edit-message';
import { cellName } from '@/shared/draft';
import { asUndoStep } from '@/shared/undo';

const TYPE = EnvironmentItemType.enum.environment;
const COLUMNS = [
  { label: '이름', width: 'w-26' },
  { label: 'URL', width: 'w-50' },
  { label: '배포 방식' },
  { label: '담당', width: 'w-28' },
];
const DUPLICATE_NOTE = '이름이 겹칩니다';
const URL_HINT = 'https://';

function EnvironmentRow({ row }: { row: EnvironmentRowView }) {
  const { doc, undoOrigin, duplicates, focusItemId } = useEnvironmentContext();
  const { id, name, url, deployMethod, owners } = row;
  const save =
    (field: 'name' | 'url' | 'deployMethod') =>
    (text: string): string | null =>
      editMessage(
        TYPE,
        updateEnvironment(doc, id, { [field]: text }, undoOrigin),
      );
  return (
    <DocTableRow
      name={name}
      focused={id === focusItemId}
      onDelete={() =>
        asUndoStep(undoOrigin, () => deleteFixedItem(doc, id, undoOrigin))
      }
    >
      <TextCell
        label={`${name} 이름`}
        value={name}
        commit={save('name')}
        cell={cellName(id, 'name')}
        mono
        suggestions={ENVIRONMENT_NAMES}
        note={duplicates.has(id) ? DUPLICATE_NOTE : undefined}
      />
      <TextCell
        label={`${name} URL`}
        value={url}
        commit={save('url')}
        cell={cellName(id, 'url')}
        placeholder={URL_HINT}
      />
      <TextCell
        label={`${name} 배포 방식`}
        value={deployMethod}
        commit={save('deployMethod')}
        cell={cellName(id, 'deployMethod')}
      />
      <OwnersCell
        label={`${name} 담당`}
        owners={owners}
        onChange={(userId, on) =>
          setEnvironmentOwner(doc, id, { userId, on }, undoOrigin)
        }
      />
    </DocTableRow>
  );
}

export interface AddingTableProps {
  /** 새 줄의 이름을 적는 중 */
  adding: boolean;
  onAdded: () => void;
}

/** 환경 표(D15): local · staging · prod … 의 주소 · 배포 방식 · 담당 */
export function EnvironmentTable({ adding, onAdded }: AddingTableProps) {
  const { doc, undoOrigin, view } = useEnvironmentContext();
  return (
    <DocTable label="환경" columns={COLUMNS}>
      {view.environments.map((row) => (
        <EnvironmentRow key={row.id} row={row} />
      ))}
      {adding && (
        <tr>
          <TextCell
            label="새 환경 이름"
            value=""
            autoFocus
            mono
            suggestions={ENVIRONMENT_NAMES}
            commit={(name) =>
              editMessage(
                TYPE,
                asUndoStep(undoOrigin, () =>
                  addEnvironment(doc, { name }, {}, undoOrigin),
                ),
              )
            }
            onDone={onAdded}
          />
          <td colSpan={COLUMNS.length} />
        </tr>
      )}
    </DocTable>
  );
}
