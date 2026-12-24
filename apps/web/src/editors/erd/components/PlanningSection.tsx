import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import {
  linkedFrom,
  liveCount,
  SourceChips,
  useItemSources,
} from '@/editors/links/panel';

const TITLE = '기획 연결';

/** 이 테이블을 이은 기획 항목 수와 칩(D13). 없으면 보이지 않는다 */
export function PlanningSection({ tableId }: { tableId: string }) {
  const sources = useItemSources(tableId);
  const count = liveCount(sources);
  return sources.length === 0 ? null : (
    <section aria-label={TITLE} className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>{TITLE}</h3>
      {count > 0 && (
        <p className="text-body-sm text-text-secondary">{linkedFrom(count)}</p>
      )}
      <SourceChips sources={sources} />
    </section>
  );
}
