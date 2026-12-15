import { useState } from 'react';

/** 코드 겹침 행마다 덮어쓸지(POL-10). 기본은 모두 건너뛰기라 덮어쓸 행 번호만 둔다 */
export function useOverwriteChoices() {
  const [overwrite, setOverwrite] = useState<ReadonlySet<number>>(new Set());
  const setChoice = (index: number, value: boolean) => {
    const next = new Set(overwrite);
    if (value) {
      next.add(index);
    } else {
      next.delete(index);
    }
    setOverwrite(next);
  };
  const setOnly = (indexes: readonly number[]) =>
    setOverwrite(new Set(indexes));
  return { overwrite, setChoice, setOnly };
}
