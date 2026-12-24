/** 내가 넣은 글에서 찾은 비밀 하나 */
export interface SpottedSecret {
  /** 고쳐 써도 같은 자리면 이어진다. 닫은 경고를 기억하는 데 쓴다 */
  readonly id: string;
  readonly text: string;
  /** 그 자리로 가서 고른다 */
  readonly reveal: () => void;
}

export const isSameList = (
  a: readonly Pick<SpottedSecret, 'id' | 'text'>[],
  b: readonly Pick<SpottedSecret, 'id' | 'text'>[],
): boolean =>
  a.length === b.length &&
  a.every(({ id, text }, at) => id === b[at]?.id && text === b[at].text);
