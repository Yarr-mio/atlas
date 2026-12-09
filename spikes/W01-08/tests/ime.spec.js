import { test, expect } from '@playwright/test';
import { cdpDriver, syntheticDriver, composeWord } from './ime-drivers.js';

const HANGEUL = [
  ['ㅎ', '하', '한'],
  ['ㄱ', '그', '글'],
];
const STRAY_JAMO = /[ㄱ-ㆎ]/;
const UNDO_CAPTURE_WAIT_MS = 600;

async function openWith(page, doc, caret) {
  await page.goto('/');
  await page.evaluate(
    ([d, c]) => {
      const [a, b] = window.spike.clients;
      b.ytext.insert(0, d);
      a.view.focus();
      a.view.dispatch({
        selection: { anchor: c === -1 ? a.view.state.doc.length : c },
      });
    },
    [doc, caret],
  );
}

const remote = (page, fn) => page.evaluate(fn);
const remoteInsert = (page, index, text) =>
  page.evaluate(
    ([i, t]) => window.spike.clients[1].ytext.insert(i, t),
    [index, text],
  );

async function snapshot(page) {
  return page.evaluate(() => {
    const [a, b] = window.spike.clients;
    return {
      a: a.view.state.doc.toString(),
      b: b.view.state.doc.toString(),
      ya: a.ytext.toString(),
      yb: b.ytext.toString(),
    };
  });
}

async function expectConverged(page, driver, expected) {
  const s = await snapshot(page);
  test
    .info()
    .annotations.push({ type: 'result', description: JSON.stringify(s.a) });
  expect(s.b).toBe(s.a);
  expect(s.ya).toBe(s.a);
  expect(s.yb).toBe(s.a);
  expect(s.a).not.toMatch(STRAY_JAMO);
  if (driver.lostCount)
    expect(await driver.lostCount(), '합성 IME가 조합 범위를 잃음').toBe(0);
  if (expected !== undefined) expect(s.a).toBe(expected);
  return s.a;
}

const isComposing = (page) =>
  page.evaluate(() => window.spike.clients[0].view.composing);

const DRIVERS = [
  ['cdp', cdpDriver],
  ['synthetic', syntheticDriver],
];

for (const [driverName, makeDriver] of DRIVERS) {
  test.describe(driverName, () => {
    test.beforeEach(({ browserName }) => {
      test.skip(
        driverName === 'cdp' && browserName !== 'chromium',
        'CDP IME는 Chromium만',
      );
    });

    test('1 조합 중 원격 변경: 앞쪽(문서 처음)에 삽입, 줄 끝 입력', async ({
      page,
    }) => {
      await openWith(page, 'abc\ndef', 3);
      const driver = await makeDriver(page);
      const composingSeen = [];
      await composeWord(page, driver, HANGEUL, async (step) => {
        composingSeen.push(await isComposing(page));
        await remoteInsert(page, 0, String(step));
      });
      test
        .info()
        .annotations.push({
          type: 'composing-at-remote',
          description: JSON.stringify(composingSeen),
        });
      await expectConverged(page, driver, '3210abc한글\ndef');
    });

    test('2 조합 중 원격 변경: 같은 줄, 조합 시작 위치 바로 앞', async ({
      page,
    }) => {
      test.fail(
        driverName === 'cdp',
        'CodeMirror 6 조합 시작 경계 버그 재현 → boundary.spec.js',
      );
      await openWith(page, 'abc\ndef', 3);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1) await remoteInsert(page, 3, 'Z');
      });
      await expectConverged(page, driver, 'abcZ한글\ndef');
    });

    test('3 조합 중 원격 변경: 조합 글자 바로 뒤(캐럿 위치)', async ({
      page,
    }) => {
      await openWith(page, 'abc\ndef', 3);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1) await remoteInsert(page, 4, 'Z');
      });
      const text = await expectConverged(page, driver);
      expect(['abc한Z글\ndef', 'abc한글Z\ndef']).toContain(text);
    });

    test('4 조합 중 원격 변경: 다음 줄 수정', async ({ page }) => {
      await openWith(page, 'abc\ndef', 3);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1)
          await remote(page, () =>
            window.spike.clients[1].ytext.insert(
              window.spike.clients[1].ytext.length,
              '!',
            ),
          );
      });
      await expectConverged(page, driver, 'abc한글\ndef!');
    });

    test('5 문서 끝(빈 마지막 줄) 입력 + 조합 중 원격 변경', async ({
      page,
    }) => {
      await openWith(page, 'abc\n', -1);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1) await remoteInsert(page, 0, 'X');
      });
      await expectConverged(page, driver, 'Xabc\n한글');
    });

    test('6 빈 문서 입력 + 조합 중 원격 변경', async ({ page }) => {
      await openWith(page, '', 0);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1) await remoteInsert(page, 0, 'X');
      });
      await expectConverged(page, driver, 'X한글');
    });

    test('7 진짜 동시 편집: 조합 중 동기화 멈춤 → 원격 변경 → 조합 중 재개', async ({
      page,
    }) => {
      await openWith(page, 'abc\ndef', 3);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 0) {
          await remote(page, () => window.spike.relay.pause());
          await remoteInsert(page, 0, 'XY');
        }
        if (step === 2) await remote(page, () => window.spike.relay.flush());
      });
      await expectConverged(page, driver, 'XYabc한글\ndef');
    });

    test('8 조합 중 원격이 조합 중인 줄을 지움', async ({ page }) => {
      await openWith(page, 'abc\ndef', 3);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1)
          await remote(page, () => window.spike.clients[1].ytext.delete(0, 5));
      });
      const { lostCount, ...withoutLostCheck } = driver;
      await expectConverged(page, withoutLostCheck, '한글def');
    });

    test('U1 조합 확정 뒤 실행 취소 · 다시 실행', async ({ page }) => {
      await openWith(page, 'abc', -1);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL);
      await page.waitForTimeout(UNDO_CAPTURE_WAIT_MS);
      await page.keyboard.press('ControlOrMeta+z');
      await expectConverged(page, driver, 'abc');
      await page.keyboard.press('ControlOrMeta+Shift+z');
      await expectConverged(page, driver, 'abc한글');
    });

    test('U2 조합 확정 직후(대기 없이) 실행 취소', async ({ page }) => {
      await openWith(page, 'abc', -1);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL);
      await page.keyboard.press('ControlOrMeta+z');
      await expectConverged(page, driver, 'abc');
    });

    test('U3 실행 취소는 내 조합만 되돌리고 원격 변경은 남김', async ({
      page,
    }) => {
      await openWith(page, 'abc', -1);
      const driver = await makeDriver(page);
      await composeWord(page, driver, HANGEUL, async (step) => {
        if (step === 1) await remoteInsert(page, 0, 'X');
      });
      await remoteInsert(page, 0, 'Y');
      await page.keyboard.press('ControlOrMeta+z');
      await expectConverged(page, driver, 'YXabc');
    });

    test('U4 실행 취소 단위: 영문 타이핑 직후 조합 → 한 번에 같이 취소되는지', async ({
      page,
    }) => {
      await openWith(page, '', 0);
      const driver = await makeDriver(page);
      await page.keyboard.type('ab');
      await composeWord(page, driver, HANGEUL);
      await page.waitForTimeout(UNDO_CAPTURE_WAIT_MS);
      await page.keyboard.type('cd');
      await page.keyboard.press('ControlOrMeta+z');
      const once = (await snapshot(page)).a;
      await page.keyboard.press('ControlOrMeta+z');
      const twice = await expectConverged(page, driver);
      test
        .info()
        .annotations.push({
          type: 'undo-steps',
          description: JSON.stringify({ once, twice }),
        });
      expect(once).toBe('ab한글');
      expect(twice).toBe('');
    });
  });
}
