import type { QaIncident } from '@polaris/schema';
import type { ReactNode } from 'react';
import {
  type IncidentSectionHead,
  incidentTitle,
} from '@/features/qa/lib/incident-view';
import { HALF } from '@/shared/geometry';
import { DocumentSheet } from '@/shared/document-sheet';

function headingId(sectionId: string): string {
  return `incident-section-${sectionId}`;
}

/** PRD처럼 두 열로 나눈 목차 */
function Toc({ sections }: { sections: readonly IncidentSectionHead[] }) {
  const half = Math.ceil(sections.length / HALF);
  return (
    <nav aria-label="목차" className="flex flex-col gap-3">
      <h2 className="text-body-sm font-medium text-text-accent">목차</h2>
      <div className="grid grid-cols-2 gap-x-8">
        {[sections.slice(0, half), sections.slice(half)].map(
          (column, index) => (
            <ol key={index} className="flex flex-col gap-1">
              {column.map(({ id, heading }) => (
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
          ),
        )}
      </div>
    </nav>
  );
}

export interface QaIncidentDocumentProps<Section extends IncidentSectionHead> {
  item: Pick<QaIncident, 'type' | 'title'>;
  /** 문서 정보 표 자리 */
  info: ReactNode;
  sections: readonly Section[];
  /** 절 제목 아래 본문, 읽기 전용이나 편집기 */
  renderBody: (section: Section) => ReactNode;
}

/** 장애 리포트 문서 한 장, 제목, 문서 정보, 목차, 절 순서 */
export function QaIncidentDocument<Section extends IncidentSectionHead>({
  item,
  info,
  sections,
  renderBody,
}: QaIncidentDocumentProps<Section>) {
  return (
    <DocumentSheet>
      <h2 className="text-center text-title font-bold break-words">
        {incidentTitle(item)}
      </h2>
      {info}
      <hr className="border-border-subtle" />
      <Toc sections={sections} />
      {sections.map((section) => (
        <section
          key={section.id}
          aria-labelledby={headingId(section.id)}
          className="flex flex-col gap-3 border-t border-border-subtle pt-8 text-body"
        >
          <h2
            id={headingId(section.id)}
            className="scroll-mt-4 text-h1 font-semibold"
          >
            {section.heading}
          </h2>
          {renderBody(section)}
        </section>
      ))}
    </DocumentSheet>
  );
}
