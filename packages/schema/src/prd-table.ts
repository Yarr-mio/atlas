import { z } from 'zod';
import { DocItem, DocumentContent } from './document.ts';

/** PRD 표 행 항목 종류(PRD-8 · 9): 대상 사용자 · 기능 요구사항(FR) · 리스크 */
export const PrdRowType = z.enum(['prd_user', 'prd_requirement', 'prd_risk']);
export type PrdRowType = z.infer<typeof PrdRowType>;

/** 표가 있는 절(PRD-4: 4 · 6 · 11절) → 그 표의 행 종류 */
export const PrdTableKey = z.enum(['users', 'functional', 'risks']);
export type PrdTableKey = z.infer<typeof PrdTableKey>;

export const PRD_TABLE_ROW_TYPE = {
  users: PrdRowType.enum.prd_user,
  functional: PrdRowType.enum.prd_requirement,
  risks: PrdRowType.enum.prd_risk,
} as const satisfies Record<PrdTableKey, PrdRowType>;

/**
 * 표마다 칸 순서(PRD-9). FR의 `code` · `title`은 anchor 코드 · 이름 칸(AnchorField)과 같은 이름이라
 * 그대로 투영된다
 */
export const PRD_TABLE_COLUMNS = {
  users: ['userType', 'description', 'needs'],
  functional: ['code', 'title', 'description', 'detail', 'priority'],
  risks: ['risk', 'impact', 'response'],
} as const satisfies Record<PrdTableKey, readonly string[]>;
export type PrdTableColumn<T extends PrdTableKey> =
  (typeof PRD_TABLE_COLUMNS)[T][number];
export type PrdColumn = PrdTableColumn<PrdTableKey>;

export const PRD_COLUMN_LABELS: Readonly<Record<PrdColumn, string>> = {
  userType: '사용자 유형',
  description: '설명',
  needs: '주요 니즈',
  code: 'ID',
  title: '기능',
  detail: '상세 요구사항',
  priority: '우선순위',
  risk: '리스크',
  impact: '영향',
  response: '대응 방안',
};

/** 한 칸에 넣을 수 있는 글자 수 */
const PRD_CELL_MAX = 5000;
const Cell = z.string().max(PRD_CELL_MAX).optional();

function cellsOf<T extends PrdTableKey>(table: T) {
  return Object.fromEntries(
    PRD_TABLE_COLUMNS[table].map((column) => [column, Cell]),
  ) as Record<PrdTableColumn<T>, typeof Cell>;
}

export const PrdUserRow = DocItem.extend({
  type: z.literal(PrdRowType.enum.prd_user),
  ...cellsOf('users'),
});

export const PrdRequirementRow = DocItem.extend({
  type: z.literal(PrdRowType.enum.prd_requirement),
  ...cellsOf('functional'),
});

export const PrdRiskRow = DocItem.extend({
  type: z.literal(PrdRowType.enum.prd_risk),
  ...cellsOf('risks'),
});

export const PrdRow = z.discriminatedUnion('type', [
  PrdUserRow,
  PrdRequirementRow,
  PrdRiskRow,
]);
export type PrdRow = z.infer<typeof PrdRow>;

/**
 * PRD 문서 JSON(S-6). 모든 항목은 공통 모양으로 보고, 종류 칸이 있는 항목은 표 행 모양까지 본다.
 * 어긋난 칸 경로가 그대로 남도록 합집합 대신 따로 검사한다
 */
export const PrdDocumentContent = DocumentContent.extend({
  items: z.record(z.uuid(), DocItem).superRefine((items, ctx) => {
    for (const [id, item] of Object.entries(items)) {
      if (item.type === undefined) {
        continue;
      }
      const result = PrdRow.safeParse(item);
      for (const issue of result.error?.issues ?? []) {
        ctx.addIssue({ ...issue, path: [id, ...issue.path] });
      }
    }
  }),
});

/** FR 번호(PRD-8): `FR-01`부터, 두 자리 */
export const FR_CODE_PREFIX = 'FR-';
export const FR_CODE_DIGITS = 2;
