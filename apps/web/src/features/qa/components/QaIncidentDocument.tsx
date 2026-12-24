import type { QaIncidentDetail } from '@polaris/schema';
import { QaIncidentBlocks } from '@/features/qa/components/QaIncidentBlocks';
import { QaIncidentInfoTable } from '@/features/qa/components/QaIncidentInfoTable';
import {
  type IncidentSectionView,
  incidentSections,
  incidentTitle,
} from '@/features/qa/lib/incident-view';
import { DocumentSheet } from '@/shared/document-sheet';

function headingId(sectionId: string): string {
  return `incident-section-${sectionId}`;
}

function Toc({ sections }: { sections: readonly IncidentSectionView[] }) {
  return (
    <nav aria-label="목차" className="flex flex-col gap-3">
      <h2 className="text-body-sm font-medium text-text-accent">목차</h2>
      <ol className="flex flex-col gap-1">
        {sections.map(({ id, heading }) => (
          <li key={id}>
            <button
              type="button"
              className="text-left text-body-sm text-text-secondary hover:text-text-accent"
              onClick={() =>
                document
                  .getElementById(headingId(id))
                  ?.scrollIntoView({ block: 'start' })
              }
            >
              {heading}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** 장애 리포트 문서 한 장, 제목, 문서 정보, 목차, 절 순서 */
export function QaIncidentDocument({ item }: { item: QaIncidentDetail }) {
  const sections = incidentSections(item);
  return (
    <DocumentSheet>
      <h2 className="text-title font-bold break-words">
        {incidentTitle(item)}
      </h2>
      <QaIncidentInfoTable type={item.type} info={item.content.info} />
      <Toc sections={sections} />
      {sections.map(({ id, heading, body }) => (
        <section
          key={id}
          aria-labelledby={headingId(id)}
          className="flex flex-col gap-3 border-t border-border-subtle pt-8 text-body"
        >
          <h2 id={headingId(id)} className="scroll-mt-4 text-h1 font-semibold">
            {heading}
          </h2>
          <QaIncidentBlocks nodes={body} />
        </section>
      ))}
    </DocumentSheet>
  );
}
