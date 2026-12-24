import {
  type ApiEndpointView,
  deleteFixedItem,
  type FixedDocEdit,
  updateApiEndpoint,
} from '@polaris/doc-model';
import { ApiStatus } from '@polaris/schema';
import { useState } from 'react';
import { BadgeMenu } from '@/editors/api-spec/components/BadgeMenu';
import { ItemMenu } from '@/editors/api-spec/components/ItemMenu';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { OpenExisting } from '@/editors/api-spec/components/OpenExisting';
import { TextCell } from '@/editors/api-spec/components/TextCell';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import {
  editError,
  METHOD_OPTIONS,
  METHOD_TONE,
  RULE,
} from '@/editors/api-spec/lib/api-labels';
import { cx } from '@/ui';

function Rejected({ edit }: { edit: FixedDocEdit }) {
  const { open } = useApiSpec();
  return (
    <p role="alert" className="text-caption text-text-danger">
      {editError(edit, RULE.path)} <OpenExisting edit={edit} onOpen={open} />
    </p>
  );
}

/** 메서드 · 경로 · 요약 · 설명(D12). 메서드나 경로를 바꿔 겹치면 거부한다(AC-CM-03) */
export function EndpointHeader({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin } = useApiSpec();
  const [rejected, setRejected] = useState<FixedDocEdit>();
  const { id, name, method, path, summary, description, status } = endpoint;
  const update = (patch: Parameters<typeof updateApiEndpoint>[2]) =>
    updateApiEndpoint(doc, id, patch, undoOrigin);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <div className="flex h-7 items-center">
          <BadgeMenu
            label="메서드"
            value={method}
            options={METHOD_OPTIONS}
            tone={METHOD_TONE[method]}
            onChange={(next) => {
              const edit = update({ method: next });
              setRejected(edit.ok ? undefined : edit);
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <NameCell
            label="경로"
            value={path}
            rule={RULE.path}
            onCommit={(text) => update({ path: text })}
            box="title"
            className={cx(
              status === ApiStatus.enum.deprecated &&
                'text-text-tertiary line-through',
            )}
          />
        </div>
        <ItemMenu
          name={name}
          onDelete={() => deleteFixedItem(doc, id, undoOrigin)}
        />
      </div>
      {rejected && <Rejected edit={rejected} />}
      <TextCell
        label="요약"
        placeholder="요약"
        value={summary}
        onChange={(text) => update({ summary: text })}
        className="text-body text-text-secondary"
      />
      <TextCell
        label="설명"
        placeholder="설명 추가"
        value={description}
        onChange={(text) => update({ description: text })}
        className="text-body-sm text-text-secondary"
      />
    </div>
  );
}
