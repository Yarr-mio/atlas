import { selectPrdTable } from '@polaris/doc-model';
import {
  type PrdColumn,
  type PrdSectionKey,
  PrdTableKey,
} from '@polaris/schema';
import type * as Y from 'yjs';

/** 표 아래 추가 버튼 글자(PRD-8) */
export const ADD_ROW_LABEL: Readonly<Record<PrdTableKey, string>> = {
  users: '사용자 추가',
  functional: '요구사항 추가',
  risks: '리스크 추가',
};

/** 표가 있는 절(4 · 6 · 11절)이면 그 표 */
export function tableOfSection(key: PrdSectionKey): PrdTableKey | undefined {
  const parsed = PrdTableKey.safeParse(key);
  return parsed.success ? parsed.data : undefined;
}

/** 행 칸 이름표: 같은 이름의 칸이 여러 행에 있어 행 번호를 붙인다 */
export function cellLabel(rowNumber: number, column: string): string {
  return `${rowNumber}행 ${column}`;
}

/** 표 종류와 상관없이 그리는 행 */
export interface TableRowView {
  readonly id: string;
  readonly cells: Readonly<Partial<Record<PrdColumn, string>>>;
}

/** 표마다 고정된 선택 함수(useDocSelector는 같은 함수를 받아야 다시 계산하지 않는다) */
export const SELECT_TABLE: Readonly<
  Record<PrdTableKey, (doc: Y.Doc) => readonly TableRowView[]>
> = {
  users: (doc) => selectPrdTable(doc, PrdTableKey.enum.users),
  functional: (doc) => selectPrdTable(doc, PrdTableKey.enum.functional),
  risks: (doc) => selectPrdTable(doc, PrdTableKey.enum.risks),
};

/** 기능 요구사항 표의 행(선택 · 연결 패널이 같이 읽는다) */
export const selectRequirements = (doc: Y.Doc) =>
  selectPrdTable(doc, PrdTableKey.enum.functional);

/**
 * 마지막 칸 오른쪽 여백(W4-D4): 칸 안 여백 12 + 행 삭제 버튼 자리 28(버튼 20 + 양옆 4) = 40.
 * 머리 칸 · 본문 칸이 같이 써서 열 정렬이 맞는다
 */
export const LAST_CELL_GUTTER = 'last:pr-10';

/**
 * 좁게 두는 칸(C01: ID · 우선순위). 나머지는 남은 폭을 나눈다.
 * 우선순위는 80에 삭제 버튼 자리 28을 더한 108이라 머리 "우선순위"가 한 줄이다(W4-D4)
 */
export const COLUMN_WIDTH: Partial<Record<PrdColumn, string>> = {
  code: 'w-24',
  priority: 'w-27',
};

/** 칸 글자 모양(C01: 우선순위는 굵게 · 가운데, W4-D6) */
export const COLUMN_TEXT: Partial<Record<PrdColumn, string>> = {
  priority: 'text-center font-semibold',
};
