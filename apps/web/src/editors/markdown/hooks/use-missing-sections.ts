import { missingRequiredSections, selectMarkdown } from '@polaris/doc-model';
import type { DevDocTemplateCategory } from '@polaris/schema';
import { useDocSelector } from '@/shared/collab';
import type * as Y from 'yjs';

/** 사람용 본문에 빠진 템플릿 필수 절(D-4). 본문이 바뀔 때마다 다시 센다 */
export function useMissingSections(
  doc: Y.Doc,
  category: DevDocTemplateCategory,
): string[] {
  const markdown = useDocSelector(doc, selectMarkdown);
  return missingRequiredSections(markdown, category);
}
