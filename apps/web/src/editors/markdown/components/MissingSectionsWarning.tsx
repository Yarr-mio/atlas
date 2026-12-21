import type { DevDocTemplateCategory } from '@polaris/schema';
import type * as Y from 'yjs';
import { useMissingSections } from '@/editors/markdown/hooks/use-missing-sections';

const SECTION_SEPARATOR = ', ';

export interface MissingSectionsWarningProps {
  doc: Y.Doc;
  category: DevDocTemplateCategory;
}

/** 편집기 위 "⚠ 필수 섹션 누락: …"(D-4). 막지 않고 알리기만 한다 */
export function MissingSectionsWarning({
  doc,
  category,
}: MissingSectionsWarningProps) {
  const missing = useMissingSections(doc, category);
  if (missing.length === 0) {
    return null;
  }
  return (
    <p
      role="status"
      className="rounded-control bg-status-warning-bg px-3 py-2 text-body-sm text-status-warning-fg"
    >
      ⚠ 필수 섹션 누락: {missing.join(SECTION_SEPARATOR)}
    </p>
  );
}
