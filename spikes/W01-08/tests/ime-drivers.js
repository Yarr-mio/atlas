import { installSyntheticIme } from './synthetic-ime.js';

const SETTLE_MS = 30;

/** Chromium 전용: CDP Input.imeSetComposition / Input.insertText — Blink의 실제 IME 경로를 탄다. */
export async function cdpDriver(page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    name: 'cdp',
    start: async () => {},
    update: (text) =>
      cdp.send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      }),
    commit: (text) => cdp.send('Input.insertText', { text }),
  };
}

/** 모든 엔진: composition 이벤트 + DOM 직접 변경. */
export async function syntheticDriver(page) {
  await page.evaluate(installSyntheticIme);
  return {
    name: 'synthetic',
    start: () => page.evaluate(() => window.synthIme.start()),
    update: (text) => page.evaluate((t) => window.synthIme.update(t), text),
    commit: (text) => page.evaluate((t) => window.synthIme.commit(t), text),
    lostCount: () => page.evaluate(() => window.synthIme.stats.lost),
  };
}

/**
 * 두벌식으로 단어를 조합한다. syllables 예: [['ㅎ','하','한'], ['ㄱ','그','글']]
 * 각 음절의 마지막 값으로 확정(compositionend)하고 다음 음절은 새 조합으로 시작한다.
 * onStep(stepIndex)는 매 조합 갱신 직후(확정 전) 불린다 — 원격 변경을 끼워 넣는 자리.
 */
export async function composeWord(page, driver, syllables, onStep) {
  let step = 0;
  for (const states of syllables) {
    await driver.start();
    for (const state of states.slice(0, -1)) {
      await driver.update(state);
      await page.waitForTimeout(SETTLE_MS);
      if (onStep) await onStep(step);
      step += 1;
    }
    await driver.commit(states.at(-1));
    await page.waitForTimeout(SETTLE_MS);
  }
}
