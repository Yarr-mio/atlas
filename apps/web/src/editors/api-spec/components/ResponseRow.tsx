import {
  type ApiResponseView,
  deleteFixedItem,
  updateApiResponse,
} from '@polaris/doc-model';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { BodyFields } from '@/editors/api-spec/components/BodyFields';
import { BodyName } from '@/editors/api-spec/components/BodyName';
import { BodyPicker } from '@/editors/api-spec/components/BodyPicker';
import { ExampleCell } from '@/editors/api-spec/components/ExampleCell';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { RemoveButton } from '@/editors/api-spec/components/RemoveButton';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { httpTone, RULE } from '@/editors/api-spec/lib/api-labels';
import { Badge, cx, IconButton } from '@/ui';

export interface ResponseRowProps {
  response: ApiResponseView;
  isNew: boolean;
}

function ResponseBody({ response }: { response: ApiResponseView }) {
  const { doc, undoOrigin } = useApiSpec();
  const { id, status, schema, fields, example } = response;
  return (
    <div className="flex flex-col gap-2 pb-2">
      <BodyFields
        label={`${status} 응답 필드`}
        parent={id}
        schema={schema}
        fields={fields}
      />
      <ExampleCell
        label={`${status} 응답 예시`}
        value={example}
        onChange={(text) =>
          updateApiResponse(doc, id, { example: text }, undoOrigin)
        }
      />
    </div>
  );
}

/** 응답 한 줄(D12): 상태 번호 · 본문 스키마. 펼치면 필드와 예시를 적는다 */
export function ResponseRow({ response, isNew }: ResponseRowProps) {
  const { doc, undoOrigin } = useApiSpec();
  const { id, status, schema, list, fields } = response;
  const [expanded, setExpanded] = useState(false);
  const label = `${status} 응답`;
  const update = (patch: Parameters<typeof updateApiResponse>[2]) =>
    updateApiResponse(doc, id, patch, undoOrigin);
  return (
    <li className="group flex flex-col gap-2">
      <div className="flex min-h-5 items-center gap-2">
        <Badge tone={httpTone(status)} className="h-auto min-h-5 px-2">
          <NameCell
            label="상태 번호"
            value={String(status)}
            rule={RULE.httpStatus}
            numeric
            autoFocus={isNew}
            onCommit={(text) => update({ status: Number(text) })}
            box="badge"
          />
        </Badge>
        <BodyName schema={schema} list={list} />
        {schema === null && (
          <span className="text-body-sm text-text-tertiary">
            {fields.length === 0 ? '본문 없음' : `필드 ${fields.length}개`}
          </span>
        )}
        <BodyPicker
          label={`${label} 본문`}
          value={{ schema, list }}
          onChange={update}
        />
        <IconButton
          size="sm"
          variant="ghost"
          label={`${label} 자세히`}
          aria-expanded={expanded}
          icon={
            <ChevronRight aria-hidden className={cx(expanded && 'rotate-90')} />
          }
          onClick={() => setExpanded(!expanded)}
          className="-my-1 size-6"
        />
        <span className="-my-1">
          <RemoveButton
            label={`${label} 지우기`}
            onRemove={() => deleteFixedItem(doc, id, undoOrigin)}
          />
        </span>
      </div>
      {expanded && <ResponseBody response={response} />}
    </li>
  );
}
