import {
  test as base,
  type BrowserContext,
  expect,
  type Page,
} from '@playwright/test';
import { DesignCanvas } from '@/support/canvas.ts';
import { E2E } from '@/support/env.ts';
import {
  canvasPath,
  createProject,
  type TestProject,
} from '@/support/project.ts';
import {
  addWorkspaceMember,
  SESSION_COOKIE,
  type SeededUser,
  seedSignedInUser,
} from '@/support/session.ts';

/** 같은 팀의 다른 팀원: 그 사람으로 로그인한 따로 된 브라우저 창 */
export interface Teammate {
  readonly user: SeededUser;
  readonly page: Page;
}

interface Fixtures {
  /** 로그인한 사용자(프로젝트를 만든 사람, owner) */
  user: SeededUser;
  /** 로그인한 사용자의 새 프로젝트 */
  project: TestProject;
  /** 그 프로젝트의 화면 설계 디자인 캔버스를 연 페이지 */
  canvas: DesignCanvas;
  /** 같은 팀에 넣은 두 번째 팀원(member)의 창 */
  teammate: Teammate;
}

/** 브라우저 창에 로그인 쿠키를 싣는다 */
export async function signIn(
  context: BrowserContext,
  user: SeededUser,
): Promise<void> {
  await context.addCookies([
    {
      name: SESSION_COOKIE,
      value: user.token,
      url: E2E.webUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
}

export const test = base.extend<Fixtures>({
  user: async ({ context }, use) => {
    const user = await seedSignedInUser('기획자 B');
    await signIn(context, user);
    await use(user);
  },
  project: async ({ request, user }, use) => {
    await use(await createProject(request, user.token));
  },
  canvas: async ({ page, project }, use) => {
    await page.goto(canvasPath(project));
    const canvas = new DesignCanvas(page);
    await expect(canvas.toolbar).toBeVisible();
    await expect(canvas.zoom).toHaveText('100%');
    await use(canvas);
  },
  teammate: async ({ browser, project }, use) => {
    const user = await seedSignedInUser('개발자 C');
    await addWorkspaceMember(project.ws, user.id);
    const context = await browser.newContext();
    await signIn(context, user);
    await use({ user, page: await context.newPage() });
    await context.close();
  },
});

export { expect };
