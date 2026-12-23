import { FixedDocPlaceholder } from '@/features/dev-docs/common/components/FixedDocPlaceholder';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';

/** 환경 · 배포 편집기 자리(W11-2-04가 채운다) */
export function EnvironmentEditor({ head }: FixedDocEditorProps) {
  return <FixedDocPlaceholder head={head} />;
}
