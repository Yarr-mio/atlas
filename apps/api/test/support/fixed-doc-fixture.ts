import type { FixedDocEdit } from '@polaris/doc-model';
import type { DevDocHead, FixedDevDocKind } from '@polaris/schema';
import { expect } from 'vitest';
import { type CollabClient, connect } from './collab-client.ts';
import { callProject, readTree } from './dev-doc-fixture.ts';
import { OK, type QaCaseFixture } from './qa-case-fixture.ts';

/** 성공한 명령이 만든 항목 id */
export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

/** 프로젝트 하위 경로를 팀원으로 읽는다 */
export async function readProject<T>(
  f: QaCaseFixture,
  path: string,
): Promise<T> {
  const response = await callProject(f, path, f.member.cookie);
  expect(response.status).toBe(OK);
  return (await response.json()) as T;
}

export interface OpenFixedDoc {
  devDocId: string;
  /** 구조화 본문 */
  documentId: string;
  client: CollabClient;
}

/** 프로젝트를 만들 때 생긴 빈 고정 문서의 구조화 본문을 연다 */
export async function openFixedDoc(
  f: QaCaseFixture,
  key: string,
  kind: FixedDevDocKind,
): Promise<OpenFixedDoc> {
  const { common } = await readTree(f, key);
  const devDocId = common.find((doc) => doc.kind === kind)!.id;
  const head = await readProject<DevDocHead>(f, `${key}/dev-docs/${devDocId}`);
  const documentId = head.documents.structured!;
  const client = await connect(f.auth.baseUrl, documentId, f.member.cookie);
  return { devDocId, documentId, client };
}
