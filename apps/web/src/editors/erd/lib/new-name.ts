const FIRST_SUFFIX = 2;

/** 아직 쓰지 않은 이름: base, base_2, base_3 … */
export function newName(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  let name = base;
  for (let suffix = FIRST_SUFFIX; used.has(name); suffix += 1) {
    name = `${base}_${suffix}`;
  }
  return name;
}
