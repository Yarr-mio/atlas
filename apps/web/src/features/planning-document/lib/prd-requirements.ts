import { selectPrdTable } from '@polaris/doc-model';
import { PrdTableKey } from '@polaris/schema';
import type * as Y from 'yjs';
import type { StoryboardRequirement } from '@/editors/storyboard';

/** PRD 기능 요구사항 표(FR) 행을 표 순서로(SB-3 · SB-6 고를 것) */
export function selectPrdRequirements(doc: Y.Doc): StoryboardRequirement[] {
  return selectPrdTable(doc, PrdTableKey.enum.functional).map((row) => ({
    id: row.id,
    code: row.cells.code,
    title: row.cells.title,
  }));
}
