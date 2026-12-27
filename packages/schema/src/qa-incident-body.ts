import { z } from 'zod';
import { PrdImage, PrdNodeType, PrdText } from './prd.ts';
import { QaTcColumnType, qaTcDefaultOptions } from './qa-tc-column.ts';

/** 본문 글 사이에 넣는 칸, TC의 칸 종류와 같은 이름 */
export const QaIncidentFieldKind = z.enum([
  QaTcColumnType.status,
  QaTcColumnType.select,
  QaTcColumnType.person,
  QaTcColumnType.date,
  QaTcColumnType.url,
]);
export type QaIncidentFieldKind = z.infer<typeof QaIncidentFieldKind>;

export const QA_INCIDENT_FIELD_NODE = 'qa_field';
export const QA_INCIDENT_FIELD_MAX = 500;

/** value는 보기 id, 직접 쓴 글, 사용자 id, 날짜, 주소 중 하나이고 빈 글은 미입력 */
export const QaIncidentFieldAttrs = z.object({
  kind: QaIncidentFieldKind,
  value: z.string().max(QA_INCIDENT_FIELD_MAX),
  /** 고를 때의 사람 이름, 팀에서 빠져도 표시 유지 */
  label: z.string().max(QA_INCIDENT_FIELD_MAX).optional(),
});
export type QaIncidentFieldAttrs = z.infer<typeof QaIncidentFieldAttrs>;

export const QaIncidentField = z.object({
  type: z.literal(QA_INCIDENT_FIELD_NODE),
  attrs: QaIncidentFieldAttrs,
});
export type QaIncidentField = z.infer<typeof QaIncidentField>;

export interface QaIncidentElement {
  type: PrdNodeType;
  attrs?: Record<string, unknown>;
  content: QaIncidentNode[];
}
export type QaIncidentNode =
  z.infer<typeof PrdText> | PrdImage | QaIncidentField | QaIncidentElement;

const QaIncidentElement: z.ZodType<QaIncidentElement> = z.object({
  type: PrdNodeType,
  attrs: z.record(z.string(), z.unknown()).optional(),
  get content() {
    return z.array(QaIncidentNode);
  },
});

/** 장애 리포트 본문 블록, PRD 블록에 칸을 더함 */
export const QaIncidentNode: z.ZodType<QaIncidentNode> = z.union([
  PrdText,
  PrdImage,
  QaIncidentField,
  QaIncidentElement,
]);

/** 칸에 보일 글, 미입력은 빈 글 */
export function qaIncidentFieldText({
  kind,
  value,
  label,
}: QaIncidentFieldAttrs): string {
  if (kind === QaIncidentFieldKind.enum.person) {
    return label ?? '';
  }
  const option = qaTcDefaultOptions(kind).find(({ id }) => id === value);
  return option?.label ?? value;
}
