import { cdp } from 'vitest/browser';

const SETTLE_MS = 30;

const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

/**
 * Chromium의 실제 IME 경로(CDP Input.imeSetComposition · insertText)로 두벌식 조합을 흉내 낸다(W01-08 스파이크).
 * syllables 예: [['ㅎ','하','한'], ['ㄱ','그','글']]. 음절마다 마지막 값으로 확정하고 다음 음절은 새 조합으로 시작한다.
 * onStep(step)은 조합 갱신 직후(확정 전) 불린다 — 원격 변경을 끼워 넣는 자리
 */
export async function composeHangul(
  syllables: readonly (readonly string[])[],
  onStep?: (step: number) => Promise<void> | void,
): Promise<void> {
  const session = cdp();
  let step = 0;
  for (const states of syllables) {
    for (const state of states.slice(0, -1)) {
      await session.send('Input.imeSetComposition', {
        text: state,
        selectionStart: state.length,
        selectionEnd: state.length,
      });
      await settle();
      await onStep?.(step);
      step += 1;
    }
    await session.send('Input.insertText', { text: states.at(-1) ?? '' });
    await settle();
  }
}
