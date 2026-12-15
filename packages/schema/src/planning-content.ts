import type { z } from 'zod';
import { DocumentContent } from './document.ts';
import { FlowDocumentContent } from './flow.ts';
import { IaDocumentContent } from './ia.ts';
import { PolicyDocumentContent } from './policy.ts';
import { PrdDocumentContent } from './prd-table.ts';
import type { PlanningKind } from './project.ts';

/** 기획 문서 종류별 저장 검증(S-6). 항목 모양을 정하지 않은 종류는 공통 모양으로 본다 */
export const PLANNING_CONTENT: Readonly<
  Record<PlanningKind, z.ZodType<DocumentContent>>
> = {
  prd: PrdDocumentContent,
  ia: IaDocumentContent,
  policy: PolicyDocumentContent,
  flow: FlowDocumentContent,
  screens: DocumentContent,
};
