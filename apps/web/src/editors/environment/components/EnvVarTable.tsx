import {
  addEnvVar,
  deleteFixedItem,
  type EnvVarView,
  updateEnvVar,
} from '@polaris/doc-model';
import { EnvironmentItemType } from '@polaris/schema';
import { EMPTY_CELL } from '@/editors/environment/components/cell-button';
import {
  DocTable,
  DocTableRow,
} from '@/editors/environment/components/DocTable';
import type { AddingTableProps } from '@/editors/environment/components/EnvironmentTable';
import { RepoCell } from '@/editors/environment/components/RepoCell';
import { TextCell } from '@/editors/environment/components/TextCell';
import { ToggleCell } from '@/editors/environment/components/ToggleCell';
import { useEnvironmentContext } from '@/editors/environment/hooks/environment-context';
import { editMessage } from '@/editors/environment/lib/edit-message';
import { asUndoStep } from '@/shared/undo';
import { Badge } from '@/ui';

const TYPE = EnvironmentItemType.enum.env_var;
const COLUMNS = [
  { label: '이름', width: 'w-40' },
  { label: '설명' },
  { label: '레포', width: 'w-15' },
  { label: '필수', width: 'w-15' },
  { label: '비밀', width: 'w-15' },
  { label: '예시', width: 'w-28' },
];
const DUPLICATE_NOTE = '이름이 겹칩니다';
const REQUIRED = { yes: '예', no: '아니오' } as const;
const SECRET = '비밀';
const SECRET_EXAMPLE = '저장하지 않음';

type EnvVarPatch = Parameters<typeof updateEnvVar>[2];

function EnvVarRow({ row }: { row: EnvVarView }) {
  const { doc, undoOrigin, duplicates, focusItemId } = useEnvironmentContext();
  const { id, name, description, repoAlias, required, secret, example } = row;
  const save = (patch: EnvVarPatch, text?: string) =>
    editMessage(TYPE, updateEnvVar(doc, id, patch, undoOrigin), text);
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
        commit={(text) => save({ name: text })}
        mono
        note={duplicates.has(id) ? DUPLICATE_NOTE : undefined}
      />
      <TextCell
        label={`${name} 설명`}
        value={description}
        commit={(text) => save({ description: text }, text)}
      />
      <RepoCell
        label={`${name} 레포`}
        value={repoAlias}
        commit={(alias) => save({ repoAlias: alias })}
      />
      <ToggleCell
        label={`${name} 필수`}
        on={required}
        onToggle={(on) => save({ required: on })}
      >
        {required ? REQUIRED.yes : REQUIRED.no}
      </ToggleCell>
      <ToggleCell
        label={`${name} 비밀`}
        on={secret}
        onToggle={(on) => save({ secret: on })}
      >
        {secret ? <Badge tone="warning">{SECRET}</Badge> : EMPTY_CELL}
      </ToggleCell>
      {secret ? (
        <td>
          <span className="flex h-7 items-center px-1 text-text-tertiary">
            {SECRET_EXAMPLE}
          </span>
        </td>
      ) : (
        <TextCell
          label={`${name} 예시`}
          value={example}
          commit={(text) => save({ example: text }, text)}
        />
      )}
    </DocTableRow>
  );
}

/** 환경 변수 표(D15). 값 칸은 없고, 비밀 변수는 예시도 두지 않는다(AC-CM-07) */
export function EnvVarTable({ adding, onAdded }: AddingTableProps) {
  const { doc, undoOrigin, view } = useEnvironmentContext();
  return (
    <DocTable label="환경 변수" columns={COLUMNS}>
      {view.envVars.map((row) => (
        <EnvVarRow key={row.id} row={row} />
      ))}
      {adding && (
        <tr>
          <TextCell
            label="새 변수 이름"
            value=""
            autoFocus
            mono
            commit={(name) =>
              editMessage(
                TYPE,
                asUndoStep(undoOrigin, () =>
                  addEnvVar(doc, { name }, {}, undoOrigin),
                ),
                name,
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
