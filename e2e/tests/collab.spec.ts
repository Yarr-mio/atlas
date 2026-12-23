import { AFTER_SAVE } from '@/support/after-save.ts';
import { settledBox } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';
import { canvasPath } from '@/support/project.ts';
import {
  addRequirement,
  MOD,
  openPlanning,
  PlanningKind,
  sectionBody,
} from '@/support/planning.ts';
import type { Locator, Page, WebSocketRoute } from '@playwright/test';

const OVERVIEW = '1. 개요';
const COMMENT_DIALOG = '블록 댓글';
const INBOX = '나에게 온 요청';
const DISCONNECTED =
  '연결이 끊겼습니다. 지금 편집하는 내용은 아직 저장되지 않았습니다. 이 화면을 닫으면 사라집니다.';

/**
 * 문서 연결(웹소켓)을 가로채 끊고 다시 잇는다. 브라우저 오프라인 흉내(setOffline)는 이미 열린 웹소켓을 끊지 않는다.
 * 끊긴 동안 다시 붙으려는 연결은 바로 닫는다
 */
async function cutCollabSockets(page: Page) {
  let online = true;
  const open = new Set<WebSocketRoute>();
  await page.routeWebSocket(/./, (socket) => {
    if (!online) {
      void socket.close();
      return;
    }
    const server = socket.connectToServer();
    open.add(socket);
    socket.onClose(() => {
      open.delete(socket);
      void server.close();
    });
  });
  return {
    cut: async () => {
      online = false;
      await Promise.all([...open].map((socket) => socket.close()));
    },
    restore: () => {
      online = true;
    },
  };
}

/** 되돌리기 한 단계로 묶이는 시간(Y.UndoManager captureTimeout 500ms)보다 길게 쉰다 */
const UNDO_STEP_GAP_MS = 600;

/** 캔버스 댓글 핀 · 댓글 도구 덮개 · 핀 대화 창(W10-05) */
const PIN = 'canvas-comment-pin';
const COMMENT_TOOL = 'canvas-comment-tool';
const PIN_DIALOG = '댓글';
/** 요소를 끌어 옮길 거리(화면 px, 100% 배율) */
const MOVE = { x: 120, y: 60 };

const overview = (page: Page) => page.getByRole('region', { name: OVERVIEW });

/** 1절 본문에 문단을 쓰고 그 블록의 댓글 창을 연다 */
async function openBlockComments(page: Page, text: string): Promise<Locator> {
  await sectionBody(page, OVERVIEW).click();
  await page.keyboard.type(text);
  await overview(page)
    .getByRole('button', { name: '댓글 달기' })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: COMMENT_DIALOG });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** 댓글 창에 글을 쓰고 보낸다. mention이 있으면 `@` 뒤 그 글자로 후보를 걸러 Enter로 고른다 */
async function sendComment(
  page: Page,
  dialog: Locator,
  text: string,
  mention?: string,
): Promise<void> {
  await dialog.getByRole('textbox', { name: '댓글 입력' }).click();
  await page.keyboard.type(text);
  if (mention) {
    await page.keyboard.type(` @${mention}`);
    await expect(
      page.getByRole('listbox', { name: '멘션할 팀원' }).getByRole('option'),
    ).toHaveCount(1);
    await page.keyboard.press('Enter');
  }
  await dialog.getByRole('button', { name: '보내기' }).click();
}

test.describe('함께 편집 (C-13 · CM · C-10 · LB-6)', () => {
  test('AC-PE-23 서로가 보이고, 블록 댓글의 @멘션이 받은함에 오고 열면 해결되며, 답글 · 댓글 링크가 그 대화를 연다', async ({
    page,
    project,
    teammate,
  }) => {
    const c = teammate.page;
    await openPlanning(page, project, PlanningKind.Prd);
    await openPlanning(c, project, PlanningKind.Prd);
    await expect(
      page.getByRole('button', { name: '함께 보는 팀원 1' }),
    ).toBeVisible();
    await expect(
      c.getByRole('button', { name: '함께 보는 팀원 1' }),
    ).toBeVisible();

    await sectionBody(c, '2. 문제 정의').click();
    await expect(
      page.getByRole('article').getByText(teammate.user.name),
    ).toBeVisible();

    const dialog = await openBlockComments(page, '공고 지원 흐름');
    await sendComment(page, dialog, '확인 부탁', '개발');
    await expect(
      dialog.getByRole('article', { name: '기획자 B의 댓글' }),
    ).toContainText(`확인 부탁 @${teammate.user.name}`, AFTER_SAVE);

    const bell = c.getByRole('button', { name: `${INBOX} 1건` });
    await bell.click();
    await c
      .getByRole('dialog', { name: INBOX })
      .getByRole('button', { name: /^멘션 기획자 B/ })
      .click();
    const opened = c.getByRole('dialog', { name: COMMENT_DIALOG });
    await expect(opened).toContainText('확인 부탁');
    await expect(
      c.getByRole('button', { name: INBOX, exact: true }),
    ).toBeVisible(AFTER_SAVE);

    await sendComment(c, opened, '확인했습니다');
    await dialog.getByRole('button', { name: '답글 1개' }).click();
    await expect(dialog).toContainText('확인했습니다');

    await page
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write']);
    await dialog.getByRole('button', { name: '댓글 창 더보기' }).click();
    await page.getByRole('menuitem', { name: '댓글 링크 복사' }).click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toMatch(/[?&]thread=/);
    const linked = await page.context().newPage();
    await linked.goto(link);
    await expect(
      linked.getByRole('dialog', { name: COMMENT_DIALOG }),
    ).toContainText('확인 부탁');
  });

  test('AC-PE-23 캔버스 요소에 댓글 도구(C)로 핀을 달면 팀원에게도 보이고 누르면 그 대화가 열리며, 요소를 옮기면 핀이 따라간다', async ({
    canvas,
    project,
    teammate,
  }) => {
    const { page } = canvas;
    await canvas.draw('r', { x: 60, y: 80, width: 160, height: 100 });
    const [rect] = await canvas.layerIds();
    await canvas.press('Escape');
    const box = await settledBox(canvas, rect!);

    await canvas.press('c');
    await expect(page.getByTestId(COMMENT_TOOL)).toBeVisible();
    await canvas.click({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const dialog = page.getByRole('dialog', { name: PIN_DIALOG });
    await dialog
      .getByRole('textbox', { name: '댓글 입력' })
      .fill('버튼 문구 확인');
    await dialog.getByRole('textbox', { name: '댓글 입력' }).press('Enter');
    await expect(dialog).toContainText('버튼 문구 확인', AFTER_SAVE);
    await expect(page.getByTestId(COMMENT_TOOL)).toBeHidden();
    const pin = page.getByTestId(PIN);
    await expect(pin).toHaveAccessibleName('기획자 B의 댓글');
    await dialog.getByRole('button', { name: '닫기' }).click();

    const c = teammate.page;
    await c.goto(canvasPath(project));
    const theirPin = c.getByTestId(PIN);
    await expect(theirPin).toBeVisible();
    await theirPin.click();
    await expect(c.getByRole('dialog', { name: PIN_DIALOG })).toContainText(
      '버튼 문구 확인',
    );

    const before = (await pin.boundingBox())!;
    const from = { x: box.x + 20, y: box.y + 20 };
    await canvas.drag(from, { x: from.x + MOVE.x, y: from.y + MOVE.y });
    await expect
      .poll(async () => {
        const after = (await pin.boundingBox())!;
        return [Math.round(after.x - before.x), Math.round(after.y - before.y)];
      })
      .toEqual([MOVE.x, MOVE.y]);
  });

  test('AC-PE-24 댓글을 해결하면 개수 버튼이 줄고 해결된 댓글에 나오며, 다시 열면 개수가 돌아온다', async ({
    page,
    project,
  }) => {
    await openPlanning(page, project, PlanningKind.Prd);
    const dialog = await openBlockComments(page, '해결할 문단');
    await sendComment(page, dialog, '이 문단 확인');
    await dialog.getByRole('button', { name: '닫기' }).click();
    const count = overview(page).getByRole('button', { name: '댓글 1개' });
    await expect(count).toBeVisible(AFTER_SAVE);

    await count.click();
    await dialog.getByRole('button', { name: '해결' }).click();
    await expect(dialog.getByRole('heading')).toHaveText(
      '1. 개요 블록 댓글 · 0',
      AFTER_SAVE,
    );
    await dialog.getByRole('button', { name: '해결된 댓글 1개 보기' }).click();
    await dialog.getByRole('button', { name: '다시 열기' }).click();
    await expect(dialog.getByRole('heading')).toHaveText(
      '1. 개요 블록 댓글 · 1',
      AFTER_SAVE,
    );
    await dialog.getByRole('button', { name: '닫기' }).click();
    await expect(count).toBeVisible();
  });

  test('AC-PE-33 같은 FR을 함께 고쳐도 충돌 창 없이 합쳐지고, ⌘Z는 내 변경만 되돌리며 팀원이 그 뒤 고친 칸은 건드리지 않는다', async ({
    page,
    project,
    teammate,
  }) => {
    const c = teammate.page;
    await openPlanning(page, project, PlanningKind.Prd);
    await addRequirement(page, '회원 가입');
    await openPlanning(c, project, PlanningKind.Prd);
    const cell = (p: Page, name: string) => p.getByRole('textbox', { name });

    // 묶음 시간 안의 변경은 ⌘Z 한 번에 함께 되돌아가므로(행 추가 · 입력), 내 변경마다 단계를 나눈다
    await page.waitForTimeout(UNDO_STEP_GAP_MS);
    await cell(page, '1행 설명').fill('B가 쓴 설명');
    await page.waitForTimeout(UNDO_STEP_GAP_MS);
    await cell(c, '1행 상세 요구사항').fill('C가 쓴 상세');
    for (const p of [page, c]) {
      await expect(cell(p, '1행 설명')).toHaveValue('B가 쓴 설명');
      await expect(cell(p, '1행 상세 요구사항')).toHaveValue('C가 쓴 상세');
    }
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.waitForTimeout(UNDO_STEP_GAP_MS);
    await cell(page, '1행 우선순위').fill('P1');
    await expect(cell(c, '1행 우선순위')).toHaveValue('P1');
    await cell(c, '1행 우선순위').fill('P0');
    await expect(cell(page, '1행 우선순위')).toHaveValue('P0');

    // B의 마지막 변경(우선순위 P1)은 C가 그 뒤 고쳐 건너뛰고, 그 앞 변경(설명)이 되돌아간다
    await page.keyboard.press(`${MOD}+Z`);
    for (const p of [page, c]) {
      await expect(cell(p, '1행 설명')).toHaveValue('');
      await expect(cell(p, '1행 우선순위')).toHaveValue('P0');
      await expect(cell(p, '1행 상세 요구사항')).toHaveValue('C가 쓴 상세');
      await expect(cell(p, '1행 기능')).toHaveValue('회원 가입');
    }
  });

  test('AC-PE-32 편집 중 연결이 끊기면 2초 뒤 토스트, 입력은 남고 다시 연결되면 저장되며 토스트가 닫힌다. 끊긴 채 닫으려 하면 이탈 확인 창', async ({
    page,
    project,
    teammate,
  }) => {
    const network = await cutCollabSockets(page);
    await openPlanning(page, project, PlanningKind.Prd);
    await sectionBody(page, OVERVIEW).click();
    await page.keyboard.type('끊기기 전 ');
    await network.cut();
    const toast = page.getByText(DISCONNECTED);
    await expect(toast).toBeVisible();
    await page.keyboard.type('끊긴 동안');
    await expect(sectionBody(page, OVERVIEW)).toContainText(
      '끊기기 전 끊긴 동안',
    );

    network.restore();
    await expect(toast).toBeHidden({ timeout: 20_000 });
    await openPlanning(teammate.page, project, PlanningKind.Prd);
    await expect(sectionBody(teammate.page, OVERVIEW)).toContainText(
      '끊기기 전 끊긴 동안',
    );

    await network.cut();
    await page.keyboard.type(' 저장 전');
    const dialog = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const leave = await dialog;
    expect(leave.type()).toBe('beforeunload');
    await leave.dismiss();
  });
});
