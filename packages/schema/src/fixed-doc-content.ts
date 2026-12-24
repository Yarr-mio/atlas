import type { z } from 'zod';
import { ApiSpecContent } from './api-spec.ts';
import { ArchitectureContent } from './architecture.ts';
import type { FixedDevDocKind } from './dev-doc-path.ts';
import type { DocumentContent } from './document.ts';
import { EnvironmentContent } from './environment.ts';
import { ErdContent } from './erd.ts';

/** 공통 고정 문서 종류별 저장 검증(S-6) */
export const FIXED_DOC_CONTENT: Readonly<
  Record<FixedDevDocKind, z.ZodType<DocumentContent>>
> = {
  api_spec: ApiSpecContent,
  erd: ErdContent,
  architecture: ArchitectureContent,
  environment: EnvironmentContent,
};
