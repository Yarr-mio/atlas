import type { PrdSectionView } from '@polaris/doc-model';
import { sectionHeadingId } from '@/editors/prd/lib/section-anchor';

/** 왼쪽 열에 둘 절 수(1~7 / 8~14) */
const FIRST_COLUMN = 7;

export interface PrdTocProps {
  sections: readonly PrdSectionView[];
}

function scrollToSection(sectionId: string): void {
  document
    .getElementById(sectionHeadingId(sectionId))
    ?.scrollIntoView({ block: 'start' });
}

/** 목차(PRD-3): 2열, 누르면 그 절 제목으로 스크롤한다 */
export function PrdToc({ sections }: PrdTocProps) {
  const columns = [
    sections.slice(0, FIRST_COLUMN),
    sections.slice(FIRST_COLUMN),
  ];
  return (
    <nav aria-label="목차" className="flex flex-col gap-3">
      <h2 className="text-body-sm font-medium text-text-accent">목차</h2>
      <div className="grid grid-cols-2 gap-x-8">
        {columns.map((column) => (
          <ol key={column[0]?.id ?? 'empty'} className="flex flex-col gap-1">
            {column.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  className="text-left text-body-sm text-text-secondary hover:text-text-accent"
                  onClick={() => scrollToSection(section.id)}
                >
                  {section.number}. {section.title}
                </button>
              </li>
            ))}
          </ol>
        ))}
      </div>
    </nav>
  );
}
