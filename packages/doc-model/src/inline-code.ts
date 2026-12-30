const BACKTICK = '`';
/** 백틱 묶음과 그 사이 글. 번갈아 나와 다음 묶음은 두 칸 뒤다 */
const PIECES = /`+|[^`]+/g;
const NEXT_RUN = 2;
const PAIR = 2;

const blank = (length: number): string => ' '.repeat(length);

/**
 * 한 줄에서 인라인 코드를 같은 길이의 공백으로 가린다. 여는 묶음만큼 다음 묶음이 닫으면 코드이고,
 * 닫지 않으면 묶음 안의 백틱끼리 짝을 짓는다. 백틱이 길게 이어져도 한 번만 훑는다
 */
export function maskInlineCode(line: string): string {
  const pieces = line.match(PIECES) ?? [];
  /** 지금 열려 있는 코드의 백틱 수. 0이면 코드 밖이다 */
  let opened = 0;
  return pieces
    .map((piece, at) => {
      if (!piece.startsWith(BACKTICK)) {
        return opened > 0 ? blank(piece.length) : piece;
      }
      const closing = opened;
      const size = piece.length - closing;
      const next = pieces[at + NEXT_RUN]?.length ?? 0;
      const left = next >= size ? size : size % PAIR;
      opened = next >= left ? left : 0;
      return (
        blank(closing + size - left) +
        (opened > 0 ? blank(left) : BACKTICK.repeat(left))
      );
    })
    .join('');
}
