import { addApiEndpoint, type ApiEndpointView } from '@polaris/doc-model';
import { ApiMethod, ApiStatus } from '@polaris/schema';
import { useState } from 'react';
import { AddItemDialog } from '@/editors/api-spec/components/AddItemDialog';
import { DuplicateNotice } from '@/editors/api-spec/components/DuplicateNotice';
import { EndpointHeader } from '@/editors/api-spec/components/EndpointHeader';
import { EndpointMeta } from '@/editors/api-spec/components/EndpointMeta';
import { ListItem } from '@/editors/api-spec/components/ListItem';
import { EmptyDetail, ListPane } from '@/editors/api-spec/components/ListPane';
import { MethodBadge } from '@/editors/api-spec/components/MethodBadge';
import { PlanningSection } from '@/editors/api-spec/components/PlanningSection';
import { ParamsSection } from '@/editors/api-spec/components/ParamsSection';
import { RequestSection } from '@/editors/api-spec/components/RequestSection';
import { ResponsesSection } from '@/editors/api-spec/components/ResponsesSection';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { METHOD_OPTIONS, RULE } from '@/editors/api-spec/lib/api-labels';
import {
  type EndpointGroup,
  endpointGroups,
} from '@/editors/api-spec/lib/endpoint-groups';
import { LinkSource } from '@/editors/links';
import { cx, Select } from '@/ui';

export interface ItemsTabProps {
  selectedId: string | undefined;
  onCreated: (id: string) => void;
}

function EndpointList({
  groups,
  selectedId,
}: {
  groups: readonly EndpointGroup[];
  selectedId: string | undefined;
}) {
  return groups.map(({ tag, endpoints }) => (
    <section key={tag ?? ''} aria-label={tag ?? undefined}>
      {tag !== null && (
        <h3 className="px-2 py-1 text-caption text-text-tertiary">{tag}</h3>
      )}
      <ul className="flex flex-col gap-0.5">
        {endpoints.map(({ id, method, path, status }) => (
          <ListItem key={id} id={id} selected={id === selectedId}>
            <MethodBadge method={method} />
            <span
              className={cx(
                'min-w-0 truncate font-mono',
                status === ApiStatus.enum.deprecated &&
                  'text-text-tertiary line-through',
              )}
            >
              {path}
            </span>
          </ListItem>
        ))}
      </ul>
    </section>
  ));
}

function EndpointDetail({ endpoint }: { endpoint: ApiEndpointView }) {
  return (
    <LinkSource itemId={endpoint.id}>
      <article aria-label={endpoint.name} className="flex flex-col gap-5">
        <DuplicateNotice id={endpoint.id} />
        <EndpointHeader endpoint={endpoint} />
        <EndpointMeta endpoint={endpoint} />
        <ParamsSection endpoint={endpoint} />
        <RequestSection endpoint={endpoint} />
        <ResponsesSection endpoint={endpoint} />
        <PlanningSection endpointId={endpoint.id} />
      </article>
    </LinkSource>
  );
}

function AddEndpointDialog({
  onCreated,
  onClose,
}: {
  onCreated: (id: string) => void;
  onClose: () => void;
}) {
  const { doc, undoOrigin } = useApiSpec();
  const [method, setMethod] = useState<ApiMethod>(ApiMethod.enum.get);
  return (
    <AddItemDialog
      title="새 엔드포인트"
      nameLabel="경로"
      placeholder="/saves/{id}"
      rule={RULE.path}
      extra={
        <Select
          label="메서드"
          value={method}
          options={METHOD_OPTIONS}
          onChange={setMethod}
        />
      }
      onAdd={(path) => addApiEndpoint(doc, { method, path }, {}, undoOrigin)}
      onOpen={onCreated}
      onClose={onClose}
    />
  );
}

/** 엔드포인트 탭(D12): 태그별 목록과 고른 것의 상세 */
export function EndpointsTab({ selectedId, onCreated }: ItemsTabProps) {
  const { endpoints } = useApiSpec().spec;
  const [adding, setAdding] = useState(false);
  const groups = endpointGroups(endpoints);
  const selected =
    endpoints.find(({ id }) => id === selectedId) ?? groups[0]?.endpoints[0];
  return (
    <>
      <ListPane
        title="엔드포인트"
        count={endpoints.length}
        addLabel="새 엔드포인트"
        onAdd={() => setAdding(true)}
        list={<EndpointList groups={groups} selectedId={selected?.id} />}
        detail={
          selected ? (
            <EndpointDetail key={selected.id} endpoint={selected} />
          ) : (
            <EmptyDetail>
              엔드포인트가 없습니다. ＋로 만들거나 OpenAPI 파일을 가져오세요.
            </EmptyDetail>
          )
        }
      />
      {adding && (
        <AddEndpointDialog
          onCreated={onCreated}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
