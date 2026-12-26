import {
  QA_TC_ENV_NAMES,
  QA_TC_TITLE_MAX,
  QaTcColumnKind,
  qaTcEnvColumnName,
  type QaTcColumn,
} from '@polaris/schema';
import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import type { QaTcPeerSelection } from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import {
  Button,
  IconButton,
  Input,
  Menu,
  MenuItem,
  Popover,
  type PopoverTriggerProps,
} from '@/ui';

const DUPLICATE_NAME = '같은 이름의 환경별 결과 열이 이미 있습니다.';
const ENTER_KEY = 'Enter';

interface EnvAddProps {
  sheetId: string;
  columns: readonly QaTcColumn[];
  actions: QaTcActions;
  onNotice: (message: string | null) => void;
}

function duplicate(columns: readonly QaTcColumn[], name: string): boolean {
  const key = name.trim().toLowerCase();
  return columns.some(
    (column) =>
      column.kind === QaTcColumnKind.envResult &&
      qaTcEnvColumnName(column).trim().toLowerCase() === key,
  );
}

function CustomName({
  columns,
  onAdd,
}: {
  columns: readonly QaTcColumn[];
  onAdd: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    if (name.trim() === '') {
      setError('환경 이름을 입력해 주세요.');
      return;
    }
    if (duplicate(columns, name)) {
      setError(DUPLICATE_NAME);
      return;
    }
    onAdd(name.trim());
  };
  return (
    <div className="flex flex-col gap-1 border-t border-border-subtle p-1">
      <div className="flex items-center gap-1">
        <Input
          aria-label="환경 이름 직접 입력"
          size="md"
          value={name}
          maxLength={QA_TC_TITLE_MAX}
          placeholder="직접 입력"
          onChange={(event) => {
            setName(event.currentTarget.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === ENTER_KEY && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <Button variant="secondary" size="md" onClick={submit}>
          추가
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-caption text-text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** 환경별 결과 열을 맨 끝에 추가하는 버튼 */
export function QaTcEnvAdd(props: EnvAddProps) {
  const add = (name: string, close: () => void) => {
    if (duplicate(props.columns, name)) {
      props.onNotice(DUPLICATE_NAME);
      return;
    }
    props.onNotice(null);
    props.actions.addEnvColumn(props.sheetId, name);
    close();
  };
  return (
    <Popover
      role="dialog"
      label="환경별 결과 추가"
      trigger={(triggerProps: PopoverTriggerProps) => (
        <Button {...triggerProps} variant="ghost" size="sm">
          환경별 결과 +
        </Button>
      )}
    >
      {(close) => (
        <div className="flex w-64 flex-col">
          {QA_TC_ENV_NAMES.map((name) => (
            <Button
              key={name}
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => add(name, close)}
            >
              {name}
            </Button>
          ))}
          <CustomName
            columns={props.columns}
            onAdd={(name) => add(name, close)}
          />
        </div>
      )}
    </Popover>
  );
}

export function QaTcColumnMenu({
  column,
  ctx,
  onNotice,
}: {
  column: QaTcColumn;
  ctx: QaTcGridContext;
  onNotice: (message: string | null) => void;
}) {
  const env = column.kind === QaTcColumnKind.envResult;
  const name = qaTcEnvColumnName(column) || '열';
  return (
    <Menu
      label={`${name} 열 메뉴`}
      trigger={(triggerProps) => (
        <IconButton
          {...triggerProps}
          label={`${name} 열 메뉴`}
          variant="ghost"
          size="sm"
          icon={<Ellipsis aria-hidden />}
        />
      )}
    >
      <MenuItem
        onSelect={() => {
          if (env) {
            ctx.onDelete('column', column.id);
            return;
          }
          onNotice(ctx.actions.convertColumn(ctx.sheetId, column.id));
        }}
      >
        {env ? '열 삭제' : '환경별 결과 열로 전환'}
      </MenuItem>
    </Menu>
  );
}

export function QaTcEnvColumnTitle({
  column,
  ctx,
  peers,
}: {
  column: QaTcColumn;
  ctx: QaTcGridContext;
  peers: readonly QaTcPeerSelection[];
}) {
  const name = qaTcEnvColumnName(column);
  return (
    <QaTcCellInput
      label={`${name} 환경 이름`}
      value={column.title}
      maxLength={QA_TC_TITLE_MAX}
      readOnly={ctx.readOnly}
      location={{ sheetId: ctx.sheetId, rowId: null, columnId: column.id }}
      peers={peers}
      onLocate={ctx.onLocate}
      onWrite={(value) =>
        ctx.actions.renameEnvColumn(ctx.sheetId, column.id, value)
      }
    />
  );
}
