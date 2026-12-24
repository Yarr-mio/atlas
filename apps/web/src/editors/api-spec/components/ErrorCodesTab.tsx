import { addApiErrorCode, ERROR_BODY_SCHEMA } from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { AddItemDialog } from '@/editors/api-spec/components/AddItemDialog';
import type { ItemsTabProps } from '@/editors/api-spec/components/EndpointsTab';
import { ErrorCodeRow } from '@/editors/api-spec/components/ErrorCodeRow';
import { ItemLink } from '@/editors/api-spec/components/ItemLink';
import { SpecTable } from '@/editors/api-spec/components/SpecTable';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE } from '@/editors/api-spec/lib/api-labels';
import { errorCodeUsages } from '@/editors/api-spec/lib/usages';
import { Button, Input } from '@/ui';

const COLUMNS = ['코드', 'HTTP', '메시지', '처리', '사용처'];
const DEFAULT_STATUS = '400';

function AddErrorCodeDialog({
  onCreated,
  onClose,
}: {
  onCreated: (id: string) => void;
  onClose: () => void;
}) {
  const { doc, undoOrigin } = useApiSpec();
  const [status, setStatus] = useState(DEFAULT_STATUS);
  return (
    <AddItemDialog
      title="새 에러 코드"
      nameLabel="코드"
      placeholder="SAVE_LIMIT_EXCEEDED"
      rule={`${RULE.errorCode} HTTP 상태는 ${RULE.httpStatus}`}
      extra={
        <Input
          label="HTTP 상태"
          inputMode="numeric"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        />
      }
      onAdd={(code) =>
        addApiErrorCode(
          doc,
          { code, httpStatus: Number(status) },
          {},
          undoOrigin,
        )
      }
      onOpen={onCreated}
      onClose={onClose}
    />
  );
}

/** 에러 코드 탭(D12-3) */
export function ErrorCodesTab({ selectedId, onCreated }: ItemsTabProps) {
  const { endpoints, schemas, errorCodes } = useApiSpec().spec;
  const [adding, setAdding] = useState(false);
  const usages = errorCodeUsages(endpoints);
  const errorBody = schemas.find(({ name }) => name === ERROR_BODY_SCHEMA);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <h2 className="flex items-center gap-1 text-body-sm font-semibold text-text">
        에러 코드 {errorCodes.length}
        {errorBody && (
          <>
            {' · 응답 본문은 공용 스키마 '}
            <ItemLink id={errorBody.id}>{errorBody.name}</ItemLink>
          </>
        )}
      </h2>
      {errorCodes.length > 0 && (
        <SpecTable removable label="에러 코드" columns={COLUMNS}>
          {errorCodes.map((error) => (
            <ErrorCodeRow
              key={error.id}
              error={error}
              users={usages.get(error.id) ?? []}
              selected={error.id === selectedId}
            />
          ))}
        </SpecTable>
      )}
      <Button
        size="sm"
        variant="secondary"
        leadingIcon={<Plus aria-hidden />}
        className="self-start"
        onClick={() => setAdding(true)}
      >
        에러 코드 추가
      </Button>
      {adding && (
        <AddErrorCodeDialog
          onCreated={onCreated}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}
