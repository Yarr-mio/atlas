import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderErd } from '@/editors/erd/testing/erd-editor-fixture';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';

/** 시드의 user를 고치고 team을 더하는 파일. 나머지는 지운다 */
export const DBML = `Table user {
  id uuid [pk]
  email varchar(255) [not null]
  name text [not null]
}
Table team {
  id uuid [pk]
}
Ref: team.id < user.id
`;
export const file = (name: string, text: string) => new File([text], name);

/** 시드를 넣은 편집기와 파일 고르기 */
export async function renderSeeded() {
  const doc = newErdDoc();
  const seeded = seedErd(doc);
  const screen = await renderErd(doc);
  await expect.element(screen.getByText('테이블 3 · 관계 2')).toBeVisible();
  const pick = (picked: File) =>
    userEvent.upload(screen.getByLabelText('DBML · Prisma 파일'), picked);
  return { doc, screen, pick, ...seeded };
}
