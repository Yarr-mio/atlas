import type { IssueDetail } from '@polaris/schema';
import type { IssuePatch } from '@/features/issues/detail/lib/field-patch';
import {
  type SaveResult,
  SaveResultKind,
} from '@/features/issues/detail/lib/save-result';

/** 제목 · 본문처럼 그 자리에서 고치는 글 칸 */
export type TextFieldName = 'title' | 'bodyMd';

export type SaveText = (
  patch: IssuePatch,
  version: number,
) => Promise<SaveResult>;

/** 고치는 중인 글과, 그 글이 바탕으로 삼은 값(고치기를 시작한 때 또는 충돌 화면에서 본 값) */
export interface TextEdit {
  draft: string;
  baseText: string;
  baseVersion: number;
}

/** 이 이슈 값을 바탕으로 draft를 고친다. draft를 안 주면 지금 글에서 시작한다 */
export function editOn(
  issue: IssueDetail,
  field: TextFieldName,
  draft = issue[field],
): TextEdit {
  return { draft, baseText: issue[field], baseVersion: issue.version };
}

/**
 * 바탕 값의 version으로 보낸다. 충돌인데 이 칸의 글이 바탕 그대로면(다른 칸만 바뀜) 덮을 글이 없으므로
 * 지금 version으로 한 번 더 보낸다
 */
export async function sendEdit(
  save: SaveText,
  field: TextFieldName,
  { draft, baseText, baseVersion }: TextEdit,
): Promise<SaveResult> {
  const patch = { [field]: draft };
  const first = await save(patch, baseVersion);
  return first.kind === SaveResultKind.Conflict &&
    first.current[field] === baseText
    ? save(patch, first.current.version)
    : first;
}
