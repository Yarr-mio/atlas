import {
  type ApiEndpointView,
  type ApiErrorCodeView,
  deleteFixedItem,
  updateApiErrorCode,
} from '@polaris/doc-model';
import { TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DeleteUsedDialog } from '@/editors/api-spec/components/DeleteUsedDialog';
import { ItemLink } from '@/editors/api-spec/components/ItemLink';
import { MethodBadge } from '@/editors/api-spec/components/MethodBadge';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { PickerPopover } from '@/editors/api-spec/components/PickerPopover';
import { RemoveButton } from '@/editors/api-spec/components/RemoveButton';
import {
  Cell,
  RemoveCell,
  ROW_CLASS,
} from '@/editors/api-spec/components/SpecTable';
import { TextCell } from '@/editors/api-spec/components/TextCell';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE } from '@/editors/api-spec/lib/api-labels';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface ErrorCodeRowProps {
  error: ApiErrorCodeView;
  users: readonly ApiEndpointView[];
  selected: boolean;
}

/** `3곳`을 누르면 쓰는 엔드포인트가 보인다 */
function UsersCell({ error, users }: Omit<ErrorCodeRowProps, 'selected'>) {
  return users.length === 0 ? (
    <span className="whitespace-nowrap text-text-tertiary">없음</span>
  ) : (
    <PickerPopover
      label={`${error.code} 사용처`}
      trigger={(props) => (
        <button
          type="button"
          aria-label={`${error.code} 사용처 ${users.length}곳`}
          className={cx(
            '-mx-1 rounded-sm px-1 whitespace-nowrap hover:bg-surface-hover',
            FOCUS_RING,
          )}
          {...props}
        >
          {users.length}곳
        </button>
      )}
    >
      {() => (
        <ul className="flex max-h-64 max-w-80 flex-col gap-1.5 overflow-y-auto p-2">
          {users.map(({ id, method, path }) => (
            <li key={id} className="flex items-center gap-2">
              <MethodBadge method={method} />
              <ItemLink id={id}>{path}</ItemLink>
            </li>
          ))}
        </ul>
      )}
    </PickerPopover>
  );
}

function CodeCell({ error: { id, code } }: { error: ApiErrorCodeView }) {
  const { doc, undoOrigin, duplicates } = useApiSpec();
  return (
    <span className="flex items-start gap-1">
      <NameCell
        label="코드"
        value={code}
        rule={RULE.errorCode}
        onCommit={(text) =>
          updateApiErrorCode(doc, id, { code: text }, undoOrigin)
        }
      />
      {duplicates.has(id) && (
        <TriangleAlert
          role="img"
          aria-label="이름 겹침"
          className="mt-0.5 size-4 shrink-0 text-status-warning-dot"
        />
      )}
    </span>
  );
}

/** 쓰는 곳이 있으면 지우기 전에 알린다 */
function RemoveCode({ error, users }: Omit<ErrorCodeRowProps, 'selected'>) {
  const { doc, undoOrigin } = useApiSpec();
  const [asking, setAsking] = useState(false);
  const { id, code } = error;
  const remove = () => deleteFixedItem(doc, id, undoOrigin);
  return (
    <>
      <RemoveButton
        label={`${code} 지우기`}
        onRemove={() => (users.length > 0 ? setAsking(true) : remove())}
      />
      {asking && (
        <DeleteUsedDialog
          kind="에러 코드"
          name={code}
          users={users.map(({ name }) => name)}
          onClose={() => setAsking(false)}
          onConfirm={remove}
        />
      )}
    </>
  );
}

/** 에러 코드 한 줄(D12-3). `[[API 명세#코드]]`로 열면 그 줄로 스크롤하고 강조한다 */
export function ErrorCodeRow({ error, users, selected }: ErrorCodeRowProps) {
  const { doc, undoOrigin } = useApiSpec();
  const row = useRef<HTMLTableRowElement>(null);
  const { id, code, httpStatus, message, handling } = error;
  const update = (patch: Parameters<typeof updateApiErrorCode>[2]) =>
    updateApiErrorCode(doc, id, patch, undoOrigin);
  useEffect(() => {
    if (selected) {
      row.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [selected]);
  return (
    <tr
      ref={row}
      aria-current={selected ? 'true' : undefined}
      className={cx(ROW_CLASS, selected && 'bg-surface-selected')}
    >
      <Cell>
        <CodeCell error={error} />
      </Cell>
      <Cell>
        <NameCell
          label={`${code} HTTP`}
          value={String(httpStatus)}
          rule={RULE.httpStatus}
          numeric
          onCommit={(text) => update({ httpStatus: Number(text) })}
        />
      </Cell>
      <Cell half>
        <TextCell
          label={`${code} 메시지`}
          value={message}
          onChange={(text) => update({ message: text })}
        />
      </Cell>
      <Cell half>
        <TextCell
          label={`${code} 처리`}
          value={handling}
          onChange={(text) => update({ handling: text })}
        />
      </Cell>
      <Cell>
        <UsersCell error={error} users={users} />
      </Cell>
      <RemoveCell>
        <RemoveCode error={error} users={users} />
      </RemoveCell>
    </tr>
  );
}
