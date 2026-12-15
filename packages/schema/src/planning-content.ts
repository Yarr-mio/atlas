import type { z } from 'zod';
import type { DocumentContent } from './document.ts';
import { FlowDocumentContent } from './flow.ts';
import { IaDocumentContent } from './ia.ts';
import { PolicyDocumentContent } from './policy.ts';
import { PrdDocumentContent } from './prd-table.ts';
import type { PlanningKind } from './project.ts';
import { ScreenDocumentContent } from './screens.ts';

/** 기획 문서 종류별 저장 검증(S-6) */
export const PLANNING_CONTENT: Readonly<
  Record<PlanningKind, z.ZodType<DocumentContent>>
> = {
  prd: PrdDocumentContent,
  ia: IaDocumentContent,
  policy: PolicyDocumentContent,
  flow: FlowDocumentContent,
  screens: ScreenDocumentContent,
};
