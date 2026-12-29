import { ProposalOpKind } from '@polaris/schema';

/** 칸 하나의 전 · 후 글. 비어 있으면 null */
export interface FieldChange {
  /** 칸 이름. 칸이 하나뿐인 대상은 없다 */
  readonly label?: string;
  readonly before: string | null;
  readonly after: string | null;
  /** 위치 · 모양 · 종류 같은 속성. 사람이 적은 내용이 아니라 비어 있었어도 추가로 보지 않는다 */
  readonly isProperty?: boolean;
}

/** 공백뿐인 글은 빈 칸이다 */
export const filledText = (text: string | undefined): string | null =>
  text === undefined || text.trim() === '' ? null : text;

export const isChanged = ({ before, after }: FieldChange) => before !== after;

/**
 * 추가 · 수정 · 삭제를 가르는 유일한 기준: 연산 이름이 아니라 대상의 이전 상태.
 * 비어 있던 곳에 내용이 들어가면 추가, 있던 내용이 없어지면 삭제, 섞였거나 속성이 바뀌면 수정이다.
 * 제안 배지 · 쓰기 정책 · 에이전트 되돌리기가 모두 이 결과를 쓴다
 */
export function changeKindOf(changes: readonly FieldChange[]): ProposalOpKind {
  const changed = changes.filter(isChanged);
  if (changed.length === 0 || changed.some(({ isProperty }) => isProperty)) {
    return ProposalOpKind.enum.edit;
  }
  if (changed.every(({ before }) => before === null)) {
    return ProposalOpKind.enum.create;
  }
  return changed.every(({ after }) => after === null)
    ? ProposalOpKind.enum.delete
    : ProposalOpKind.enum.edit;
}
