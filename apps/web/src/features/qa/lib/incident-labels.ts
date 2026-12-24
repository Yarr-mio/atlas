import type { QaIncidentType } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const QA_INCIDENT_TYPE_TONE: Record<QaIncidentType, BadgeTone> = {
  report: 'warning',
  retrospective: 'info',
};

/** 문서 제목 앞에 붙는 타입 이름 */
export const QA_INCIDENT_TITLE_PREFIX: Record<QaIncidentType, string> = {
  report: '[장애 보고서]',
  retrospective: '[장애 회고]',
};

/** 만들기 모달의 타입 설명 */
export const QA_INCIDENT_TYPE_HELP: Record<QaIncidentType, string> = {
  report: '무엇이 얼마나 멈췄는지, 원인과 조치, 재발 방지 대책을 보고하는 문서',
  retrospective: '잘된 점과 아쉬운 점을 돌아보고 시스템의 개선점을 찾는 문서',
};

export const IncidentExportFormat = {
  Word: 'docx',
  Pdf: 'pdf',
} as const;
export type IncidentExportFormat =
  (typeof IncidentExportFormat)[keyof typeof IncidentExportFormat];
