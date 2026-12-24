interface Ordered {
  readonly id: string;
}

export const MoveStep = { Up: -1, Down: 1 } as const;
export type MoveStep = (typeof MoveStep)[keyof typeof MoveStep];

/**
 * id를 index 자리로 옮기려면 어느 항목 뒤에 둬야 하는지(moveFixedItem의 after, null은 맨 앞).
 * 옮길 수 없거나 그대로면 undefined
 */
function afterFor(
  items: readonly Ordered[],
  id: string,
  index: number,
): string | null | undefined {
  const from = items.findIndex((item) => item.id === id);
  if (from === -1 || from === index || index < 0 || index >= items.length) {
    return undefined;
  }
  const rest = items.filter((item) => item.id !== id);
  return rest[index - 1]?.id ?? null;
}

/** 끌어서 target 줄에 놓았을 때 */
export const dropAfter = (
  items: readonly Ordered[],
  id: string,
  target: string,
) =>
  afterFor(
    items,
    id,
    items.findIndex((item) => item.id === target),
  );

/** 한 칸 위 · 아래로 */
export const stepAfter = (
  items: readonly Ordered[],
  id: string,
  step: MoveStep,
) => afterFor(items, id, items.findIndex((item) => item.id === id) + step);
