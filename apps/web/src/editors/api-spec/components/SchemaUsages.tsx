import { ItemLink } from '@/editors/api-spec/components/ItemLink';
import { MethodBadge } from '@/editors/api-spec/components/MethodBadge';
import { Section } from '@/editors/api-spec/components/Section';
import type { SchemaUsage } from '@/editors/api-spec/lib/usages';

const PLACE_SEPARATOR = ' · ';

const Places = ({ places }: { places: readonly string[] }) => (
  <span className="text-body-sm text-text-secondary">
    {places.join(PLACE_SEPARATOR)}
  </span>
);

/** 이 스키마를 쓰는 엔드포인트와 다른 스키마(D12-2) */
export function SchemaUsages({ usage }: { usage: SchemaUsage }) {
  return (
    <Section title="사용처">
      {usage.count === 0 ? (
        <p className="text-body-sm text-text-tertiary">쓰는 곳이 없습니다.</p>
      ) : (
        <ul aria-label="사용처" className="flex flex-col gap-1.5">
          {usage.endpoints.map(({ endpoint, places }) => (
            <li key={endpoint.id} className="flex items-center gap-2">
              <MethodBadge method={endpoint.method} />
              <ItemLink id={endpoint.id}>{endpoint.path}</ItemLink>
              <Places places={places} />
            </li>
          ))}
          {usage.schemas.map(({ schema, places }) => (
            <li key={schema.id} className="flex items-center gap-2">
              <ItemLink id={schema.id}>{schema.name}</ItemLink>
              <Places places={places} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
