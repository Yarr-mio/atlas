import { test, expect } from '@playwright/test';
import { cdpDriver, composeWord } from './ime-drivers.js';

/**
 * 조합 경계(조합 시작 위치)에 원격 변경이 들어오는 경우를 Chromium 실제 IME 경로(CDP)로 반복 확인한다.
 * 정답 기준: 두 클라이언트 일치 + 원격 글자를 빼면 정확히 'abc한글\ndef' (음절 중복 · 유실 · 낱자 없음).
 */
const HANGEUL = [
  ['ㅎ', '하', '한'],
  ['ㄱ', '그', '글'],
];
const BASE = 'abc\ndef';
const CARET = 3;
const EXPECTED_LOCAL = 'abc한글\ndef';
const REMOTE_CHAR = 'Z';
/** step → 그 시점 조합 시작 위치. step 0·1은 첫 음절(3), 2·3은 둘째 음절(4). */
const COMPOSITION_START = [3, 3, 4, 4];

const KNOWN_BROKEN = ['yjs', 'cm-direct'];

const MODES = {
  yjs: 'y-codemirror.next 원격 변경',
  'cm-direct': 'Yjs 없이 A view.dispatch (CodeMirror만)',
  'yjs-hold': 'y-codemirror.next + 조합 중 원격 반영 보류(완화안)',
  awareness: '원격 커서만 조합 시작 위치로 이동(글자 변경 없음)',
};

async function applyRemote(page, mode, index) {
  await page.evaluate(
    ([m, i, ch]) => {
      const [a, b] = window.spike.clients;
      if (m === 'cm-direct')
        a.view.dispatch({ changes: { from: i, insert: ch } });
      else if (m === 'awareness') {
        const pos = window.spike.Y.relativePositionToJSON(
          window.spike.Y.createRelativePositionFromTypeIndex(b.ytext, i),
        );
        window.spike.peers[1].awareness.setLocalStateField('cursor', {
          anchor: pos,
          head: pos,
        });
      } else b.ytext.insert(i, ch);
    },
    [mode, index, REMOTE_CHAR],
  );
}

test.beforeEach(({ browserName }) =>
  test.skip(browserName !== 'chromium', 'CDP IME는 Chromium만'),
);

for (const [mode, label] of Object.entries(MODES)) {
  for (const step of [0, 1, 2, 3]) {
    test(`조합 시작 위치에 원격 삽입 · ${label} · step ${step}`, async ({
      page,
    }) => {
      test.fail(
        KNOWN_BROKEN.includes(mode),
        'CodeMirror 6 조합 시작 경계 버그 재현(중복 음절)',
      );
      await page.goto('/');
      await page.evaluate(
        ([d, c, hold]) => {
          const [a, b] = window.spike.clients;
          window.spike.holdEl.checked = hold;
          b.ytext.insert(0, d);
          a.view.focus();
          a.view.dispatch({ selection: { anchor: c } });
        },
        [BASE, CARET, mode === 'yjs-hold'],
      );
      const driver = await cdpDriver(page);
      await composeWord(page, driver, HANGEUL, async (s) => {
        if (s === step) await applyRemote(page, mode, COMPOSITION_START[s]);
      });
      await page.waitForTimeout(50);
      const s = await page.evaluate(() =>
        window.spike.clients.map((c) => c.view.state.doc.toString()),
      );
      test
        .info()
        .annotations.push({
          type: 'result',
          description: JSON.stringify(s[0]),
        });
      expect(s[1]).toBe(s[0]);
      expect(s[0].replace(REMOTE_CHAR, '')).toBe(EXPECTED_LOCAL);
    });
  }
}
