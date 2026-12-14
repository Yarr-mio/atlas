/** after의 칸 중 하나라도 before와 다르면 true. 바뀐 행만 고쳐 쓰려고 쓴다 */
export function hasChanges<T extends object>(
  before: T,
  after: Partial<T>,
): boolean {
  return (Object.keys(after) as (keyof T)[]).some(
    (key) => before[key] !== after[key],
  );
}
