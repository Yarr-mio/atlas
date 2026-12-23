import {
  addApiResponse,
  type ApiEndpointView,
  setApiEndpointError,
} from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { AddButton } from '@/editors/api-spec/components/AddButton';
import { ItemLink } from '@/editors/api-spec/components/ItemLink';
import { PickerPopover } from '@/editors/api-spec/components/PickerPopover';
import { RemoveButton } from '@/editors/api-spec/components/RemoveButton';
import { ResponseRow } from '@/editors/api-spec/components/ResponseRow';
import { SearchList } from '@/editors/api-spec/components/SearchList';
import { Section } from '@/editors/api-spec/components/Section';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { httpTone } from '@/editors/api-spec/lib/api-labels';
import { freeStatus } from '@/editors/api-spec/lib/new-item';
import { Badge, Button } from '@/ui';

/** 이 엔드포인트가 내는 에러 코드(D12): 상태 번호 · 코드 · 메시지 */
function ErrorRows({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin, spec } = useApiSpec();
  return spec.errorCodes
    .filter(({ id }) => endpoint.errors.includes(id))
    .map(({ id, code, httpStatus, message }) => (
      <li key={id} className="group flex min-h-5 items-center gap-2">
        <Badge tone={httpTone(httpStatus)} className="px-2">
          {httpStatus}
        </Badge>
        <ItemLink id={id}>{code}</ItemLink>
        <span className="min-w-0 truncate text-body-sm text-text-secondary">
          {message}
        </span>
        <span className="-my-1">
          <RemoveButton
            label={`${code} 빼기`}
            onRemove={() =>
              setApiEndpointError(
                doc,
                endpoint.id,
                { errorCode: id, on: false },
                undoOrigin,
              )
            }
          />
        </span>
      </li>
    ));
}

/** 에러 코드 탭에 있는 것에서 고른다(직접 입력 없음) */
function ErrorPicker({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin, spec } = useApiSpec();
  const { id, errors } = endpoint;
  return (
    <PickerPopover
      label="에러 코드"
      trigger={(props) => (
        <Button
          size="sm"
          variant="ghost"
          leadingIcon={<Plus aria-hidden />}
          {...props}
        >
          에러 코드 추가
        </Button>
      )}
    >
      {() => (
        <SearchList
          label="에러 코드 찾기"
          placeholder="에러 코드 찾기"
          empty="에러 코드 탭에서 먼저 만들어 주세요."
          options={spec.errorCodes.map(({ id: code, ...error }) => ({
            value: code,
            label: error.code,
            hint: String(error.httpStatus),
            selected: errors.includes(code),
          }))}
          onPick={(errorCode) =>
            setApiEndpointError(
              doc,
              id,
              { errorCode, on: !errors.includes(errorCode) },
              undoOrigin,
            )
          }
        />
      )}
    </PickerPopover>
  );
}

export function ResponsesSection({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin } = useApiSpec();
  const [newId, setNewId] = useState<string>();
  const { id: parent, responses, errors } = endpoint;
  const add = () => {
    const status = freeStatus(responses.map((response) => response.status));
    const edit = addApiResponse(doc, { parent, status }, {}, undoOrigin);
    setNewId(edit.ok ? edit.id : undefined);
  };
  return (
    <Section title="응답">
      {responses.length + errors.length > 0 && (
        <ul aria-label="응답" className="flex flex-col gap-1.5">
          {responses.map((response) => (
            <ResponseRow
              key={response.id}
              response={response}
              isNew={response.id === newId}
            />
          ))}
          <ErrorRows endpoint={endpoint} />
        </ul>
      )}
      <div className="flex gap-2">
        <AddButton label="응답 추가" onAdd={add} />
        <ErrorPicker endpoint={endpoint} />
      </div>
    </Section>
  );
}
