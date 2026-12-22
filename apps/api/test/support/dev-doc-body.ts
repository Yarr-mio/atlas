import { markdownTextOf } from '@polaris/doc-model';
import { DevDocCategory, type DevDocHead } from '@polaris/schema';
import { expect } from 'vitest';
import { connect, waitFor } from './collab-client.ts';
import { callProject, createDevDoc } from './dev-doc-fixture.ts';
import { OK, type QaCaseFixture } from './qa-case-fixture.ts';

export const STORE_TIMEOUT_MS = 20_000;

/** 같은 브랜치 폴더 · 카테고리에 문서를 만든다 */
export function newDoc(
  f: QaCaseFixture,
  key: string,
  title: string,
): Promise<DevDocHead> {
  return createDevDoc(f, key, {
    branchName: 'feat/recovery',
    category: DevDocCategory.enum.plan,
    title,
  });
}

export async function storedMarkdown(
  f: QaCaseFixture,
  documentId: string,
): Promise<string> {
  const row = await f.testDb.db
    .tenant(f.workspaceId)
    .documentContent.findUnique({
      where: { documentId },
      select: { markdown: true },
    });
  return row?.markdown ?? '';
}

/** 협업 연결로 본문 끝에 덧붙이고 저장될 때까지 기다린다(링크 투영도 같은 저장에서 쓰인다) */
export async function appendBody(
  f: QaCaseFixture,
  documentId: string,
  markdown: string,
): Promise<void> {
  const client = await connect(f.auth.baseUrl, documentId, f.member.cookie);
  const text = markdownTextOf(client.doc);
  text.insert(text.length, markdown);
  await waitFor(
    async () => (await storedMarkdown(f, documentId)).endsWith(markdown),
    STORE_TIMEOUT_MS,
  );
  client.close();
}

/** 저장된 본문에 기대한 글이 들어올 때까지 기다린다 */
export function bodyBecomes(
  f: QaCaseFixture,
  documentId: string,
  expected: string,
): Promise<boolean> {
  return waitFor(
    async () => (await storedMarkdown(f, documentId)).includes(expected),
    STORE_TIMEOUT_MS,
  );
}

export async function backlinkIds(
  f: QaCaseFixture,
  key: string,
  devDocId: string,
): Promise<string[]> {
  const response = await callProject(
    f,
    `${key}/dev-docs/${devDocId}/backlinks`,
    f.member.cookie,
  );
  expect(response.status).toBe(OK);
  const body = (await response.json()) as { items: { devDocId: string }[] };
  return body.items.map(({ devDocId }) => devDocId);
}
