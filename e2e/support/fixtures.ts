import { test as base, expect } from '@playwright/test';
import { DesignCanvas } from '@/support/canvas.ts';
import { E2E } from '@/support/env.ts';
import {
  canvasPath,
  createProject,
  type TestProject,
} from '@/support/project.ts';
import { SESSION_COOKIE, seedSignedInUser } from '@/support/session.ts';

interface Fixtures {
  /** 로그인한 사용자의 새 프로젝트 */
  project: TestProject;
  /** 그 프로젝트의 화면 설계 디자인 캔버스를 연 페이지 */
  canvas: DesignCanvas;
}

export const test = base.extend<Fixtures>({
  project: async ({ context, request }, use) => {
    const user = await seedSignedInUser();
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: user.token,
        url: E2E.webUrl,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
    await use(await createProject(request, user.token));
  },
  canvas: async ({ page, project }, use) => {
    await page.goto(canvasPath(project));
    const canvas = new DesignCanvas(page);
    await expect(canvas.toolbar).toBeVisible();
    await expect(canvas.zoom).toHaveText('100%');
    await use(canvas);
  },
});

export { expect };
