import type { LinkTarget } from '@polaris/schema';
import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import {
  linkedFrom,
  liveCount,
  SourceChips,
  SourcesFailed,
  useContractSources,
  useItemSources,
} from '@/editors/links/panel';

const TITLE = '기획 연결';

function LinkedSources({ sources }: { sources: readonly LinkTarget[] }) {
  const count = liveCount(sources);
  return (
    <>
      {count > 0 && (
        <p className="text-body-sm text-text-secondary">{linkedFrom(count)}</p>
      )}
      <SourceChips sources={sources} />
    </>
  );
}

/** 이 테이블을 이은 기획 항목 수와 칩(D13). 없으면 보이지 않고, 읽지 못했으면 실패를 알린다 */
export function PlanningSection({ tableId }: { tableId: string }) {
  const { failed } = useContractSources();
  const sources = useItemSources(tableId);
  return sources.length === 0 && !failed ? null : (
    <section aria-label={TITLE} className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>{TITLE}</h3>
      {failed ? <SourcesFailed /> : <LinkedSources sources={sources} />}
    </section>
  );
}
