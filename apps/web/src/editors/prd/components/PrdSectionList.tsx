import type { PrdSectionView } from '@polaris/doc-model';
import type * as Y from 'yjs';
import { PrdSectionTable } from '@/editors/prd/components/PrdSectionTable';
import {
  type ImageTools,
  SectionEditor,
} from '@/editors/prd/components/SectionEditor';
import type { RequirementSelection } from '@/editors/prd/hooks/use-requirement-selection';
import type { UndoOrigin } from '@/shared/undo';

export interface PrdSectionListProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  sections: readonly PrdSectionView[];
  tools: ImageTools;
  requirement: RequirementSelection;
}

/** 14개 절(PRD-4). 4 · 6 · 11절은 제목 아래 표가 먼저 온다 */
export function PrdSectionList({
  doc,
  undoOrigin,
  sections,
  tools,
  requirement,
}: PrdSectionListProps) {
  return sections.map((section) => (
    <div key={section.id} className="flex flex-col gap-8">
      <hr className="border-border-subtle" />
      <SectionEditor
        doc={doc}
        section={section}
        tools={tools}
        beforeBody={
          <PrdSectionTable
            doc={doc}
            undoOrigin={undoOrigin}
            sectionKey={section.key}
            requirement={requirement}
          />
        }
      />
    </div>
  ));
}
