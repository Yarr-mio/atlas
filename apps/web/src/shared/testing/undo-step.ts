/** Yjs가 잇단 변경을 ⌘Z 한 번으로 묶는 시간(500ms)보다 조금 길게 */
const PAST_CAPTURE_MS = 600;

/** 사람이 쉬었다 하는 것처럼, 다음 변경이 새 ⌘Z 단계가 될 때까지 기다린다 */
export function nextUndoStep(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, PAST_CAPTURE_MS));
}
