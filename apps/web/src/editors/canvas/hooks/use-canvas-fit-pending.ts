import { useOptionsStore } from '@xyflow/react';

/** 전체 보기(처음 열 때 · `맞춤`)를 아직 기다리는지. 그동안 옮긴 화면은 전체 보기가 덮어쓴다. Canvas 안에서 부른다 */
export function useCanvasFitPending(): boolean {
  return useOptionsStore((state) => state.fitViewQueued);
}
