import { PLANNING_KIND_LABEL, PlanningKind } from '@polaris/schema';
import { fileNameOf } from '@/shared/export';

export const ExportFormat = {
  Word: 'docx',
  Pdf: 'pdf',
} as const;
export type ExportFormat = (typeof ExportFormat)[keyof typeof ExportFormat];

/**
 * 내려받을 파일 이름(PRD-14): PRD는 문서명, 비었으면 `PRD`. 다른 기획 문서는 제목 칸이 없어 종류 이름.
 * 파일 이름에 못 쓰는 글자는 `_`로 바꾼다
 */
export function exportFileName(
  kind: PlanningKind,
  docName: string,
  format: ExportFormat,
): string {
  const name = kind === PlanningKind.enum.prd ? docName : '';
  return fileNameOf(name, PLANNING_KIND_LABEL[kind], format);
}
