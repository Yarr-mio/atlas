import {
  markdownTextOf,
  selectEnvironment,
  selectMarkdown,
  updateEnvironment,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  renderEnvironment,
  seedEnvironment,
} from '@/editors/environment/testing/environment-fixture';
import { composeHangul } from '@/editors/markdown/testing/cdp-ime';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { teammateOf } from '@/shared/testing/teammate-doc';
import { nextUndoStep } from '@/shared/testing/undo-step';
import { useViewport } from '@/shared/testing/viewport';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const OTHER_KEY = ['sk', 'live', 'f6g7h8i9j0'].join('_');
const MATE_KEY = ['sk', 'live', 'k1l2m3n4o5'].join('_');
const PASSWORD_LINE = ['DB_PASSWORD', 'hunter42'].join('=');
/** 타이핑이 멈춘 뒤 보기까지(800ms)보다 넉넉한 시간. 조합 중에는 보기를 미뤄 기다릴 상태가 없는 곳에만 쓴다 */
const PAST_SETTLE_MS = 1_200;
const HANGEUL = [['ㅎ', '하', '한']] as const;

const pastSettle = () =>
  new Promise((resolve) => setTimeout(resolve, PAST_SETTLE_MS));
const countText = (count: number) =>
  new RegExp(
    `비밀 값으로 보이는 글이 ${count}곳 있습니다. 팀원과 AI 도구가 볼 수 있고, 지워도 변경 이력에는 남습니다.`,
  );

async function open(doc: Y.Doc = seedEnvironment().doc) {
  const screen = await renderEnvironment(doc);
  return {
    doc,
    screen,
    runbook: screen.getByRole('textbox', { name: '실행 · 배포 절차' }),
    warning: screen.getByRole('alert'),
    button: (name: string) =>
      screen.getByRole('alert').getByRole('button', { name }),
    example: screen.getByRole('textbox', { name: 'S3_BUCKET 예시' }),
  };
}

function paste(target: Element, text: string) {
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', text);
  target.dispatchEvent(
    new ClipboardEvent('paste', {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  );
}

describe('비밀 값 경고(AC-CM-07)', () => {
  useViewport({ width: 1280, height: 800 });

  it('붙여넣은 비밀을 알리고, `보기`가 그 자리를 고르고, 지우면 사라진다', async () => {
    const { doc, runbook, warning, button } = await open();
    await runbook.click();
    paste(runbook.element(), `키 ${FAKE_KEY} 로 부른다\n\n끝`);
    await expect.element(warning).toMatchTextContent(countText(1));
    expect(selectMarkdown(doc)).toBe(`키 ${FAKE_KEY} 로 부른다\n\n끝`);

    await button('보기').click();
    await expect.element(runbook).toHaveFocus();
    expect(getSelection()?.toString()).toBe(FAKE_KEY);
    await userEvent.keyboard('{Backspace}');
    await expect.element(warning).not.toBeInTheDocument();
    await nextUndoStep();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.poll(() => selectMarkdown(doc)).toContain(FAKE_KEY);
    paste(runbook.element(), ` ${OTHER_KEY} `);
    await expect.element(warning).toMatchTextContent(countText(1));
    await button('보기').click();
    expect(getSelection()?.toString()).toBe(OTHER_KEY);
  });

  it('닫으면 이어 쳐도 다시 뜨지 않고, 새 비밀이 들어오면 새것만 알린다', async () => {
    const { runbook, warning, button } = await open();
    await runbook.click();
    await userEvent.keyboard(PASSWORD_LINE);
    await expect.element(warning).toMatchTextContent(countText(1));
    await button('닫기').click();
    await expect.element(warning).not.toBeInTheDocument();

    await runbook.click();
    await userEvent.keyboard('{Control>}{End}{/Control}3');
    await userEvent.keyboard(`{Enter}${FAKE_KEY}`);
    await expect.element(warning).toMatchTextContent(countText(1));
  });

  it('표 칸도 적은 그대로 저장하고 같은 경고로 알린다', async () => {
    const { doc, screen, example, warning, button } = await open();
    await example.fill(FAKE_KEY);
    await userEvent.keyboard('{Enter}');
    await screen
      .getByRole('textbox', { name: 'prod 배포 방식' })
      .fill(`키 ${OTHER_KEY} 로 배포`);
    await userEvent.keyboard('{Enter}');
    await expect.element(warning).toMatchTextContent(countText(2));
    const { envVars, environments } = selectEnvironment(doc);
    expect(envVars.map((each) => each.example)).toContain(FAKE_KEY);
    expect(environments.at(-1)?.deployMethod).toBe(`키 ${OTHER_KEY} 로 배포`);

    await button('보기').click();
    await expect.element(example).toHaveFocus();
    await button('보기').click();
    const method = screen.getByRole('textbox', { name: 'prod 배포 방식' });
    await expect.element(method).toHaveFocus();
    const input = method.element() as HTMLInputElement;
    expect(
      input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0),
    ).toBe(OTHER_KEY);

    await screen.getByRole('switch', { name: 'S3_BUCKET 비밀' }).click();
    await expect.element(warning).toMatchTextContent(countText(1));
    await button('닫기').click();
    await expect.element(warning).not.toBeInTheDocument();
  });

  it('비밀과 같은 글이 칸에 또 있어도 `보기`가 비밀을 고르고, 비밀만 지우면 사라진다', async () => {
    const { screen, warning, button } = await open();
    const method = screen.getByRole('textbox', { name: 'prod 배포 방식' });
    const line = `db 접속 ${['DB_PASSWORD', 'db'].join('=')}`;
    await method.fill(line);
    await userEvent.keyboard('{Enter}');
    await expect.element(warning).toMatchTextContent(countText(1));

    await button('보기').click();
    await expect.element(method).toHaveFocus();
    const input = method.element() as HTMLInputElement;
    expect([input.selectionStart, input.selectionEnd]).toEqual([
      line.length - 'db'.length,
      line.length,
    ]);
    await method.fill('db 접속');
    await userEvent.keyboard('{Enter}');
    await expect.element(warning).not.toBeInTheDocument();
  });

  it('팀원이 넣은 것과 열 때부터 있던 것에는 뜨지 않고, 내 화면에만 뜬다', async () => {
    const { doc, prod } = seedEnvironment();
    markdownTextOf(doc).insert(0, `전부터 ${PASSWORD_LINE}\n`);
    const theirs = teammateOf(doc);
    const { runbook, warning, button } = await open(doc);
    updateEnvironment(theirs, prod, { deployMethod: FAKE_KEY });
    markdownTextOf(theirs).insert(0, `${FAKE_KEY}\n`);
    await expect.element(runbook).toMatchTextContent(new RegExp(FAKE_KEY));
    await runbook.click();
    await userEvent.keyboard('{Control>}{End}{/Control}평범한 글');

    const mate = await renderEnvironment(theirs);
    await runbook.first().click();
    await userEvent.keyboard(`{Control>}{End}{/Control} ${OTHER_KEY}`);
    await expect.element(warning).toMatchTextContent(countText(1));
    await button('보기').click();
    expect(getSelection()?.toString()).toBe(OTHER_KEY);
    await expect.poll(() => selectMarkdown(theirs)).toContain(OTHER_KEY);
    const mateScreen = page.elementLocator(mate.container);
    paste(
      mateScreen.getByRole('textbox', { name: '실행 · 배포 절차' }).element(),
      `${MATE_KEY} `,
    );
    const mateWarning = mateScreen.getByRole('alert');
    await expect.element(mateWarning).toMatchTextContent(countText(1));
    await mateWarning.getByRole('button', { name: '보기' }).click();
    expect(getSelection()?.toString()).toBe(MATE_KEY);
  });

  it('한글을 조합하는 동안에는 뜨지 않고, 조합이 끝나면 뜬다', async () => {
    const { runbook, warning } = await open();
    await runbook.click();
    await userEvent.keyboard(`${PASSWORD_LINE} `);
    await composeHangul(HANGEUL, async (step) => {
      if (step === 0) {
        await pastSettle();
        expect(warning.query()).toBeNull();
      }
    });
    await expect.element(warning).toMatchTextContent(countText(1));
  });
});
