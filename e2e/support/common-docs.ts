import type { Page } from '@playwright/test';
import type { TestProject } from '@/support/project.ts';

/** 개발 화면 사이드바에서 공통 문서를 연다 */
export async function openCommonDoc(
  page: Page,
  { ws, key }: TestProject,
  name: 'API 명세' | 'ERD',
): Promise<void> {
  await page.goto(`/w/${ws}/p/${key}/docs`);
  await page.getByRole('link', { name, exact: true }).click();
}
