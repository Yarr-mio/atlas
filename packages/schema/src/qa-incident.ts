import { z } from 'zod';
import { ProjectParam } from './project.ts';
import { QA_BUG_TITLE_MAX, qaBugKey } from './qa-bug.ts';
import { QaIncidentNode } from './qa-incident-body.ts';
import {
  QaIncidentInfoKey,
  QaIncidentSectionKey,
  QaIncidentType,
} from './qa-incident-fields.ts';
import { QaTcRowLink } from './qa-tc-column.ts';

export const QA_INCIDENT_TITLE_MAX = 200;
export const QA_INCIDENT_INFO_MAX = 500;
export const QA_INCIDENT_BUG_LIMIT = 20;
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

/** 문서나 브랜치 연결 하나, label은 연결할 때의 이름으로 대상이 없어져도 표시 유지 */
export const QaIncidentLink = z.object({
  link: QaTcRowLink,
  label: z.string().max(QA_INCIDENT_INFO_MAX),
});
export type QaIncidentLink = z.infer<typeof QaIncidentLink>;

/** 연결한 버그 리포트 하나, title은 연결할 때의 제목으로 지금 제목을 읽지 못해도 표시 유지 */
export const QaIncidentBug = z.object({
  bugId: z.uuid(),
  seq: z.int().positive(),
  title: z.string().max(QA_BUG_TITLE_MAX),
});
export type QaIncidentBug = z.infer<typeof QaIncidentBug>;

/** 연결한 버그 리포트의 번호와 제목, 화면과 파일 공용 */
export function qaIncidentBugText({
  seq,
  title,
}: Pick<QaIncidentBug, 'seq' | 'title'>): string {
  return `${qaBugKey(seq)} ${title}`;
}

/** 문서 본문, 원본은 Y.Doc이고 절은 번호 순 */
export const QaIncidentContent = z.object({
  info: QaIncidentInfo,
  links: z.array(QaIncidentLink),
  bugs: z.array(QaIncidentBug),
  sections: z.array(
    z.object({
      id: z.uuid(),
      key: QaIncidentSectionKey,
      body: z.array(QaIncidentNode),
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

/** 장애 리포트 협업 연결 이름 앞부분, 기획 문서와 TC 연결과 구분 */
export const QA_INCIDENT_COLLAB_PREFIX = 'qa-incident:';

export function qaIncidentCollabName(incidentId: string): string {
  return `${QA_INCIDENT_COLLAB_PREFIX}${incidentId}`;
}
