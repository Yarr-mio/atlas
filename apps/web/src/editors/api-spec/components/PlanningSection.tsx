import { Section } from '@/editors/api-spec/components/Section';
import {
  SourceChips,
  SourcesFailed,
  useContractSources,
  useItemSources,
} from '@/editors/links/panel';

/** 이 엔드포인트를 이은 기획 항목(D12). 없으면 보이지 않고, 읽지 못했으면 실패를 알린다 */
export function PlanningSection({ endpointId }: { endpointId: string }) {
  const { failed } = useContractSources();
  const sources = useItemSources(endpointId);
  return sources.length === 0 && !failed ? null : (
    <Section title="기획 연결">
      {failed ? <SourcesFailed /> : <SourceChips sources={sources} />}
    </Section>
  );
}
