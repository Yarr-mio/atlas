import { useDevDocTree } from '@/features/dev-docs';
import type { IssuesParams } from '@/features/issues/lib/links';
import type { SelectOption } from '@/ui';

/** 이을 개발 문서 후보: 공통 문서 + 브랜치 폴더 문서(트리 순서) */
export function useDevDocOptions({
  ws,
  projectKey,
}: IssuesParams): SelectOption<string>[] {
  const { data: tree } = useDevDocTree(ws, projectKey);
  return [
    ...(tree?.common ?? []),
    ...(tree?.branches ?? []).flatMap(({ docs }) => docs),
  ].map(({ id, title }) => ({ value: id, label: title }));
}
