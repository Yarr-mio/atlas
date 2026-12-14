import { z } from 'zod';

/** PRD 14개 절(PRD-4). 순서가 곧 절 번호다 */
export const PRD_SECTION_KEYS = [
  'overview',
  'problem',
  'goals',
  'users',
  'scope',
  'functional',
  'nonfunctional',
  'flow',
  'priority',
  'metrics',
  'risks',
  'release',
  'glossary',
  'attachments',
] as const;
export const PrdSectionKey = z.enum(PRD_SECTION_KEYS);
export type PrdSectionKey = z.infer<typeof PrdSectionKey>;

/** 절 제목(C01 · C21). 회색 안내 문구의 이름은 hint로 따로 둔다 */
export const PRD_SECTIONS: Readonly<
  Record<PrdSectionKey, { title: string; hint: string }>
> = {
  overview: { title: '개요', hint: '개요' },
  problem: { title: '문제 정의', hint: '문제 정의' },
  goals: { title: '목표', hint: '목표' },
  users: { title: '대상 사용자', hint: '대상 사용자' },
  scope: { title: '범위', hint: '범위' },
  functional: { title: '기능 요구사항', hint: '기능 요구사항' },
  nonfunctional: { title: '비기능 요구사항', hint: '비기능 요구사항' },
  flow: { title: '사용자 흐름', hint: '사용자 흐름' },
  priority: { title: '우선순위 정의', hint: '우선순위 정의' },
  metrics: { title: '성공 지표 (KPI)', hint: '성공 지표' },
  risks: { title: '리스크 및 대응', hint: '리스크 및 대응' },
  release: { title: '출시 계획', hint: '출시 계획' },
  glossary: { title: '용어 정의', hint: '용어 정의' },
  attachments: { title: '첨부', hint: '첨부' },
};

/** 5절 범위의 처음 소제목(PRD-4 "범위(포함 · 제외)"). 새 PRD를 처음 열 때만 넣는다 */
export const PRD_SCOPE_SUBHEADINGS = ['포함 범위', '제외 범위'] as const;

/** 문서 정보 표 8칸(PRD-2). 순서가 표의 칸 순서다 */
export const PRD_INFO_FIELDS = [
  'docName',
  'docNumber',
  'version',
  'author',
  'writtenOn',
  'reviewer',
  'product',
  'platform',
] as const;
export const PrdInfoField = z.enum(PRD_INFO_FIELDS);
export type PrdInfoField = z.infer<typeof PrdInfoField>;

export const PRD_INFO_LABELS: Readonly<Record<PrdInfoField, string>> = {
  docName: '문서명',
  docNumber: '문서 번호',
  version: '버전',
  author: '작성자',
  writtenOn: '작성일',
  reviewer: '검토자',
  product: '제품명',
  platform: '대상 플랫폼',
};

/** 한 칸에 넣을 수 있는 글자 수 */
const PRD_INFO_MAX = 200;

export const PrdInfo = z.partialRecord(
  PrdInfoField,
  z.string().max(PRD_INFO_MAX),
);
export type PrdInfo = z.infer<typeof PrdInfo>;

/** 본문 블록 종류(PRD-6 `/` 메뉴 · PRD-7 단축 · PRD+3 표 · PRD-12 이미지) */
export const PrdNodeType = z.enum([
  'paragraph',
  'heading',
  'bullet_list',
  'ordered_list',
  'list_item',
  'blockquote',
  'code_block',
  'horizontal_rule',
  'hard_break',
  'table',
  'table_row',
  'table_header',
  'table_cell',
]);
export type PrdNodeType = z.infer<typeof PrdNodeType>;

/** 글자 서식(PRD-6: 굵게 · 기울임 · 취소선 · 인라인 코드) */
export const PrdMarkType = z.enum(['strong', 'em', 'strike', 'code']);
export type PrdMarkType = z.infer<typeof PrdMarkType>;

export const PrdImageAlign = z.enum(['left', 'center', 'right']);
export type PrdImageAlign = z.infer<typeof PrdImageAlign>;

export const PRD_IMAGE_NODE = 'image';
/** 넣을 때 긴 변 최대(PRD-12) */
export const PRD_IMAGE_MAX_EDGE = 1920;

export const PrdText = z.object({
  type: z.literal('text'),
  text: z.string(),
  marks: z.partialRecord(PrdMarkType, z.unknown()).optional(),
});

/** 이미지는 asset_id만 담는다(S-10). 완료 확인을 통과한 자산만 넣는다 */
export const PrdImage = z.object({
  type: z.literal(PRD_IMAGE_NODE),
  attrs: z.object({
    assetId: z.uuid(),
    width: z.number().positive().optional(),
    align: PrdImageAlign.optional(),
  }),
});
export type PrdImage = z.infer<typeof PrdImage>;

export interface PrdElement {
  type: PrdNodeType;
  attrs?: Record<string, unknown>;
  content: PrdNode[];
}
export type PrdNode = z.infer<typeof PrdText> | PrdImage | PrdElement;

export const PrdElement: z.ZodType<PrdElement> = z.object({
  type: PrdNodeType,
  attrs: z.record(z.string(), z.unknown()).optional(),
  get content() {
    return z.array(PrdNode);
  },
});

export const PrdNode: z.ZodType<PrdNode> = z.union([
  PrdText,
  PrdImage,
  PrdElement,
]);

/** 절 하나. 절마다 따로 두어 MCP 구조 연산이 절 ID로 찾는다(W14) */
export const PrdSection = z.object({
  key: PrdSectionKey,
  body: z.array(PrdNode),
});
export type PrdSection = z.infer<typeof PrdSection>;

/** Y.Doc `prd` 공유 타입의 JSON(저장 노트 "문서 타입별 데이터 위치" PRD 행) */
export const PrdContent = z.object({
  info: PrdInfo,
  sections: z.record(z.uuid(), PrdSection),
});
export type PrdContent = z.infer<typeof PrdContent>;
