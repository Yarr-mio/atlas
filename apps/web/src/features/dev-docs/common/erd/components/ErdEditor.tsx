import { FixedDocPlaceholder } from '@/features/dev-docs/common/components/FixedDocPlaceholder';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';

/** ERD 편집기 자리(W11-2-03가 채운다) */
export function ErdEditor({ head }: FixedDocEditorProps) {
  return <FixedDocPlaceholder head={head} />;
}
