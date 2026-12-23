import { FixedDocPlaceholder } from '@/features/dev-docs/common/components/FixedDocPlaceholder';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';

/** API 명세 편집기 자리(W11-2-02가 채운다) */
export function ApiSpecEditor({ head }: FixedDocEditorProps) {
  return <FixedDocPlaceholder head={head} />;
}
