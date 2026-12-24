import { type ApiEndpointView, updateApiEndpoint } from '@polaris/doc-model';
import { BodyFields } from '@/editors/api-spec/components/BodyFields';
import { BodyName } from '@/editors/api-spec/components/BodyName';
import { BodyPicker } from '@/editors/api-spec/components/BodyPicker';
import { ExampleCell } from '@/editors/api-spec/components/ExampleCell';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { Section } from '@/editors/api-spec/components/Section';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE } from '@/editors/api-spec/lib/api-labels';

/** 요청 본문(D12): `요청 · SavedPostingCreate`와 필드 표, 콘텐츠 타입, 예시 */
export function RequestSection({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin } = useApiSpec();
  const { id, requestSchema, requestList, requestFields } = endpoint;
  const { requestContentType, requestExample } = endpoint;
  const body = { schema: requestSchema, list: requestList };
  const hasBody =
    requestSchema !== null || requestFields.length > 0 || requestExample !== '';
  const update = (patch: Parameters<typeof updateApiEndpoint>[2]) =>
    updateApiEndpoint(doc, id, patch, undoOrigin);
  return (
    <Section
      title="요청"
      aside={
        <>
          {requestSchema !== null && (
            <>
              <span aria-hidden>·</span>
              <BodyName {...body} />
            </>
          )}
          <BodyPicker
            label="요청 본문"
            value={body}
            onChange={({ schema, list }) =>
              update({
                ...(schema === undefined ? {} : { requestSchema: schema }),
                ...(list === undefined ? {} : { requestList: list }),
              })
            }
          />
          {hasBody && (
            <span className="ml-auto text-caption font-normal text-text-tertiary">
              <NameCell
                label="콘텐츠 타입"
                value={requestContentType}
                rule={RULE.identifier}
                onCommit={(text) => update({ requestContentType: text })}
              />
            </span>
          )}
        </>
      }
    >
      <BodyFields
        label="요청 필드"
        parent={id}
        schema={requestSchema}
        fields={requestFields}
      />
      {hasBody && (
        <ExampleCell
          label="요청 예시"
          value={requestExample}
          onChange={(text) => update({ requestExample: text })}
        />
      )}
    </Section>
  );
}
