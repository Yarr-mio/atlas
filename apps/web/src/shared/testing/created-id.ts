import type { FixedDocEdit } from '@polaris/doc-model';

/** 성공한 고정 문서 명령이 만든(고친) 항목 id */
export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}
