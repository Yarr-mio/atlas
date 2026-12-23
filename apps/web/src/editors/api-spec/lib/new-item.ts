/** `＋`로 만든 줄의 처음 이름: field, field2, field3… 이미 쓰는 이름은 건너뛴다 */
export function freeName(base: string, used: readonly string[]): string {
  const taken = new Set(used);
  let name = base;
  for (let next = 2; taken.has(name); next += 1) {
    name = `${base}${next}`;
  }
  return name;
}

const FIRST_STATUS = 200;

/** 아직 안 적은 상태 번호. 200부터 찾는다 */
export function freeStatus(used: readonly number[]): number {
  const taken = new Set(used);
  let status = FIRST_STATUS;
  while (taken.has(status)) {
    status += 1;
  }
  return status;
}
