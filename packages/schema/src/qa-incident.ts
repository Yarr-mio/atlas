import { z } from 'zod';
import { PrdNode } from './prd.ts';
import { ProjectParam } from './project.ts';
import {
  QaIncidentInfoKey,
  QaIncidentSectionKey,
  QaIncidentType,
} from './qa-incident-fields.ts';

export const QA_INCIDENT_TITLE_MAX = 200;
export const QA_INCIDENT_INFO_MAX = 500;
/** PostgreSQL INTEGER 상한 */
export const QA_INCIDENT_SEQ_MAX = 2_147_483_647;

export const QaIncidentTitle = z
  .string()
  .trim()
  .min(1)
  .max(QA_INCIDENT_TITLE_MAX);

export const QaIncidentSeq = z.coerce
  .number()
  .int()
  .min(1)
  .max(QA_INCIDENT_SEQ_MAX);

export const QaIncidentSeqParam = ProjectParam.extend({ seq: QaIncidentSeq });
export type QaIncidentSeqParam = z.infer<typeof QaIncidentSeqParam>;

/** 번호, 작성자, 템플릿 내용은 서버가 정함 */
export const CreateQaIncidentInput = z.object({
  type: QaIncidentType,
  title: QaIncidentTitle,
});
export type CreateQaIncidentInput = z.infer<typeof CreateQaIncidentInput>;

export const QaIncidentInfo = z.partialRecord(
  QaIncidentInfoKey,
  z.string().max(QA_INCIDENT_INFO_MAX),
);
export type QaIncidentInfo = z.infer<typeof QaIncidentInfo>;

/** 문서 본문, 원본은 Y.Doc이고 절은 번호 순 */
export const QaIncidentContent = z.object({
  info: QaIncidentInfo,
  sections: z.array(
    z.object({
      id: z.uuid(),
      key: QaIncidentSectionKey,
      body: z.array(PrdNode),
    }),
  ),
});
export type QaIncidentContent = z.infer<typeof QaIncidentContent>;

/** 목록 한 줄, 본문 제외 */
export const QaIncident = z.object({
  id: z.uuid(),
  seq: z.int().positive(),
  key: z.string(),
  type: QaIncidentType,
  title: z.string(),
  createdBy: z.object({ userId: z.uuid(), name: z.string() }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type QaIncident = z.infer<typeof QaIncident>;

export const QaIncidentList = z.object({ items: z.array(QaIncident) });
export type QaIncidentList = z.infer<typeof QaIncidentList>;

export const QaIncidentDetail = QaIncident.extend({
  content: QaIncidentContent,
});
export type QaIncidentDetail = z.infer<typeof QaIncidentDetail>;

/** 화면 표기용 장애 번호 */
export function qaIncidentKey(seq: number): string {
  return `INC-${seq}`;
}
