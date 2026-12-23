import type { FixedDevDocKind } from '@polaris/schema';
import {
  type ComponentType,
  lazy,
  type LazyExoticComponent,
  Suspense,
} from 'react';
import type { FixedDocEditorProps } from '@/features/dev-docs/common/lib/fixed-doc-editor';
import { BodyLoading } from '@/features/dev-docs/components/BodyLoading';

/** 종류별 편집기는 그 문서를 처음 열 때 받는다 */
const EDITOR_CHUNK: Readonly<
  Record<
    FixedDevDocKind,
    LazyExoticComponent<ComponentType<FixedDocEditorProps>>
  >
> = {
  api_spec: lazy(async () => ({
    default: (
      await import('@/features/dev-docs/common/api-spec/components/ApiSpecEditor')
    ).ApiSpecEditor,
  })),
  erd: lazy(async () => ({
    default: (
      await import('@/features/dev-docs/common/erd/components/ErdEditor')
    ).ErdEditor,
  })),
  architecture: lazy(async () => ({
    default: (
      await import('@/features/dev-docs/common/architecture/components/ArchitectureEditor')
    ).ArchitectureEditor,
  })),
  environment: lazy(async () => ({
    default: (
      await import('@/features/dev-docs/common/environment/components/EnvironmentEditor')
    ).EnvironmentEditor,
  })),
};

/** 고정 문서 종류에 맞는 편집기 */
export function FixedDocEditor({
  kind,
  ...props
}: FixedDocEditorProps & { kind: FixedDevDocKind }) {
  const Editor = EDITOR_CHUNK[kind];
  return (
    <Suspense fallback={<BodyLoading />}>
      <Editor {...props} />
    </Suspense>
  );
}
