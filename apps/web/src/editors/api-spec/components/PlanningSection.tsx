import { Section } from '@/editors/api-spec/components/Section';
import { SourceChips, useItemSources } from '@/editors/links/panel';

/** 이 엔드포인트를 이은 기획 항목(D12). 없으면 보이지 않는다 */
export function PlanningSection({ endpointId }: { endpointId: string }) {
  const sources = useItemSources(endpointId);
  return sources.length === 0 ? null : (
    <Section title="기획 연결">
      <SourceChips sources={sources} />
    </Section>
  );
}
