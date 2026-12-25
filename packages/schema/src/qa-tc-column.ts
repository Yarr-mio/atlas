import { z } from 'zod';
import { LinkTargetRef } from './link-target.ts';

/** TC 열 칸 종류 */
export const QaTcColumnType = {
  text: 'text',
  status: 'status',
  select: 'select',
  person: 'person',
  date: 'date',
  url: 'url',
  page: 'page',
} as const;
export type QaTcColumnType =
  (typeof QaTcColumnType)[keyof typeof QaTcColumnType];

export const QA_TC_OPTION_LIMIT = 20;
export const QA_TC_OPTION_LABEL_MAX = 50;
export const QA_TC_ROW_LINK_LIMIT = 20;
export const QA_TC_STATUS_TODO = 'todo';

export const QaTcOption = z.object({
  id: z.string().min(1).max(QA_TC_OPTION_LABEL_MAX),
  label: z.string().min(1).max(QA_TC_OPTION_LABEL_MAX),
});
export type QaTcOption = z.infer<typeof QaTcOption>;

export const QA_TC_DEFAULT_STATUS_OPTIONS: readonly QaTcOption[] = [
  { id: QA_TC_STATUS_TODO, label: '할 일' },
  { id: 'in_progress', label: '진행 중' },
  { id: 'pass', label: '성공' },
  { id: 'fail', label: '실패' },
];

export const QA_TC_DEFAULT_SELECT_OPTIONS: readonly QaTcOption[] = [
  { id: 'happy_path', label: 'Happy Path' },
  { id: 'edge', label: 'Edge' },
  { id: 'regression', label: 'Regression' },
  { id: 'normal', label: 'Normal' },
];

export const QaTcColumnTypeName = z.enum([
  QaTcColumnType.text,
  QaTcColumnType.status,
  QaTcColumnType.select,
  QaTcColumnType.person,
  QaTcColumnType.date,
  QaTcColumnType.url,
  QaTcColumnType.page,
]);

export const QaTcRowLinkKind = {
  planning: 'planning',
  devDoc: 'dev_doc',
  branch: 'branch',
} as const;

export const QaTcRowLink = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal(QaTcRowLinkKind.planning),
    documentId: LinkTargetRef.shape.documentId,
    itemKey: LinkTargetRef.shape.itemKey,
  }),
  z.object({
    kind: z.literal(QaTcRowLinkKind.devDoc),
    devDocId: z.uuid(),
  }),
  z.object({
    kind: z.literal(QaTcRowLinkKind.branch),
    devBranchId: z.uuid(),
  }),
]);
export type QaTcRowLink = z.infer<typeof QaTcRowLink>;

/** 같은 대상인지 비교하는 값 */
export function qaTcRowLinkKey(link: QaTcRowLink): string {
  if (link.kind === QaTcRowLinkKind.planning) {
    return `${link.documentId}:${link.itemKey}`;
  }
  return link.kind === QaTcRowLinkKind.devDoc
    ? link.devDocId
    : link.devBranchId;
}

export const QaTcRowLinks = z.array(QaTcRowLink).max(QA_TC_ROW_LINK_LIMIT);
export type QaTcRowLinks = z.infer<typeof QaTcRowLinks>;

/** 열 종류에 맞는 기본 선택지, 텍스트 등은 빈 목록 */
export function qaTcDefaultOptions(
  type: QaTcColumnType,
): readonly QaTcOption[] {
  if (type === QaTcColumnType.status) {
    return QA_TC_DEFAULT_STATUS_OPTIONS;
  }
  if (type === QaTcColumnType.select) {
    return QA_TC_DEFAULT_SELECT_OPTIONS;
  }
  return [];
}

/** 저장된 결과 값의 Status 선택지 id */
export function qaTcStatusOptionId(
  result: 'pass' | 'fail' | 'in_progress' | null,
): string {
  return result ?? QA_TC_STATUS_TODO;
}
