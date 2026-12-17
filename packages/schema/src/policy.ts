import { z } from 'zod';
import { DocItem, DocumentContent } from './document.ts';
import { PrdNode } from './prd.ts';

/** 문서당 정책 행 최대 개수(POL-6) */
export const POLICY_ROW_LIMIT = 10_000;

/** 정책 정의표 항목 종류(저장 노트 "문서 타입별 데이터 위치": 표 · 열 · 행 · 병합) */
export const PolicyItemType = z.enum([
  'policy_table',
  'policy_column',
  'policy_row',
  'policy_merge',
  'policy_relation',
]);
export type PolicyItemType = z.infer<typeof PolicyItemType>;

/** 표 글자색 · 배경색 · 머리글 테마(POL-5). 웹이 상태 톤 토큰으로 바꾼다. default는 기본 글자 · 바탕 */
export const PolicyTone = z.enum([
  'default',
  'neutral',
  'info',
  'success',
  'warning',
  'review',
  'danger',
]);
export type PolicyTone = z.infer<typeof PolicyTone>;

/** 열의 뜻. 정책 코드 칸은 병합할 수 없고(DEC-07), 코드 · 정책명 칸이 anchor 이름이 된다 */
export const PolicyColumnRole = z.enum(['code', 'name']);
export type PolicyColumnRole = z.infer<typeof PolicyColumnRole>;

/** 행 항목의 셀 칸 이름 접두사: `cell:<열 id>` */
export const POLICY_CELL_PREFIX = 'cell:';
/** 예전 셀(W04 결정 3)의 셀 전체 서식 칸 이름 접두사: `format:<열 id>`. 읽기만 하고 새로 쓰지 않는다 */
export const POLICY_FORMAT_PREFIX = 'format:';

/**
 * 셀 값 JSON(POL-21): 블록 편집기 본문(Y.XmlFragment → PRD 본문과 같은 블록 JSON).
 * 예전 셀은 글자 하나(`format:` 칸이 셀 전체 서식)이고 편집을 시작할 때 블록으로 바뀐다
 */
export const PolicyCellValue = z.union([z.string(), z.array(PrdNode)]);
export type PolicyCellValue = z.infer<typeof PolicyCellValue>;

const Size = z.number().positive().finite();

export const PolicyTableItem = DocItem.extend({
  type: z.literal(PolicyItemType.enum.policy_table),
  title: z.string(),
  x: z.number().finite(),
  y: z.number().finite(),
  textTone: PolicyTone.optional(),
  fillTone: PolicyTone.optional(),
  headerTone: PolicyTone.optional(),
});

export const PolicyColumnItem = DocItem.extend({
  type: z.literal(PolicyItemType.enum.policy_column),
  table: z.uuid(),
  title: z.string(),
  role: PolicyColumnRole.optional(),
  columnWidth: Size.optional(),
});

/** 셀은 `cell:<열 id>` 칸에 블록 본문(Y.XmlFragment)으로 둔다. 셀마다 따로라 동시 편집이 합쳐진다 */
export const PolicyRowItem = DocItem.extend({
  type: z.literal(PolicyItemType.enum.policy_row),
  table: z.uuid(),
  rowHeight: Size.optional(),
  /** CSV 덮어쓰기 표시(POL-10 · TR-7 ②). 덮어쓸 때마다 새 값이 되어 연결된 FR · 화면에 "바뀜"이 다시 뜬다 */
  overwriteMark: z.uuid().optional(),
});

/** 병합 = 같은 표의 두 행 · 두 열이 감싸는 사각형. 가려진 셀 값은 그대로 둔다(POL-22) */
export const PolicyMergeItem = DocItem.extend({
  type: z.literal(PolicyItemType.enum.policy_merge),
  table: z.uuid(),
  rowFrom: z.uuid(),
  rowTo: z.uuid(),
  columnFrom: z.uuid(),
  columnTo: z.uuid(),
});

/** 관계 종류(POL-7): 표 머리끼리 = 표 관계, 행 연결점끼리 = 행 관계 */
export const PolicyRelationKind = z.enum(['table', 'row']);
export type PolicyRelationKind = z.infer<typeof PolicyRelationKind>;

/**
 * 관계선(POL-7 · 8 · 15). 문서 안 연결이라 link로 투영하지 않는다(저장 노트 "문서 내부 연결").
 * from · to = 표 id(표 관계) 또는 행 id(행 관계). 끝이 지워지면 화면에서 숨고 되살리면 돌아온다.
 * 곡선은 가운데 손잡이를 옮긴 거리(캔버스 px, 없으면 기본 곡선), 이름 위치는 선 위 비율(0~1, 없으면 가운데)
 */
export const PolicyRelationItem = DocItem.extend({
  type: z.literal(PolicyItemType.enum.policy_relation),
  kind: PolicyRelationKind,
  from: z.uuid(),
  to: z.uuid(),
  title: z.string(),
  bendX: z.number().finite().optional(),
  bendY: z.number().finite().optional(),
  labelAt: z.number().min(0).max(1).optional(),
});

export const PolicyItem = z.discriminatedUnion('type', [
  PolicyTableItem,
  PolicyColumnItem,
  PolicyRowItem,
  PolicyMergeItem,
  PolicyRelationItem,
]);
export type PolicyItem = z.infer<typeof PolicyItem>;

function liveRowCount(items: Record<string, PolicyItem>): number {
  return Object.values(items).filter(
    (item) =>
      item.type === PolicyItemType.enum.policy_row && item.deleted !== true,
  ).length;
}

/** 정책 정의표 문서 JSON. 저장 때 이것으로 검증한다(S-6) */
export const PolicyDocumentContent = DocumentContent.extend({
  items: z
    .record(z.uuid(), PolicyItem)
    .refine((items) => liveRowCount(items) <= POLICY_ROW_LIMIT, {
      message: `정책 행은 문서당 ${POLICY_ROW_LIMIT}개까지다`,
    }),
});
