interface Visit {
  readonly id: string;
  /** 아직 따라가지 않은 참조 */
  readonly waiting: string[];
}

/**
 * 서로 가리키는 항목끼리 묶는다(강한 연결 요소, Tarjan). 가리켜지는 묶음이 먼저 나오므로 앞에서부터 한 번씩 계산하면 된다.
 * 항목과 참조를 한 번씩만 보고, 깊게 이어져도 호출 스택을 쓰지 않는다
 */
export function referenceGroups(
  ids: Iterable<string>,
  refsOf: (id: string) => readonly string[],
): string[][] {
  const order = new Map<string, number>();
  const lowest = new Map<string, number>();
  const open: string[] = [];
  const isOpen = new Set<string>();
  const groups: string[][] = [];

  const enter = (id: string): Visit => {
    lowest.set(id, order.size);
    order.set(id, order.size);
    open.push(id);
    isOpen.add(id);
    return { id, waiting: [...refsOf(id)] };
  };
  const lower = (id: string, value: number | undefined) => {
    if (value !== undefined) {
      lowest.set(id, Math.min(lowest.get(id) ?? value, value));
    }
  };
  /** 참조를 다 따라갔다. 더 앞선 항목에 닿지 않았으면 여기서부터가 한 묶음이다 */
  const leave = (id: string, from: Visit | undefined) => {
    if (lowest.get(id) === order.get(id)) {
      const group = open.splice(open.lastIndexOf(id));
      group.forEach((member) => isOpen.delete(member));
      groups.push(group);
    }
    if (from) {
      lower(from.id, lowest.get(id));
    }
  };
  const walk = (start: string) => {
    const path = [enter(start)];
    for (let visit = path.at(-1); visit; visit = path.at(-1)) {
      const target = visit.waiting.pop();
      if (target === undefined) {
        path.pop();
        leave(visit.id, path.at(-1));
      } else if (!order.has(target)) {
        path.push(enter(target));
      } else if (isOpen.has(target)) {
        lower(visit.id, order.get(target));
      }
    }
  };

  for (const id of ids) {
    if (!order.has(id)) {
      walk(id);
    }
  }
  return groups;
}
