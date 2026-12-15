/**
 * 행을 눌러 고르기(CV-34): 그냥 누르면 그 행만, Shift · ⌘/Ctrl을 누르고 누르면 더하거나 뺀다
 */
export function nextLayerSelection(
  current: ReadonlySet<string>,
  id: string,
  additive: boolean,
): ReadonlySet<string> {
  if (!additive) {
    return new Set([id]);
  }
  const next = new Set(current);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}
