import { useMutation, useQuery } from '@tanstack/react-query';
import { type DocTarget, linksApi } from '@/features/dev-docs/links/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const BACKLINKS = 'backlinks';
const EXTERNAL_LINKS = 'external-links';

/** 개발 문서 쿼리 아래에 둬서 SSE dev_doc(링크 투영이 바뀌면 옴)가 무효화한다 */
function linksKey({ ws, projectKey, devDocId }: DocTarget, kind: string) {
  return [...wsKeys.devDocs(ws), projectKey, kind, devDocId] as const;
}

export function useBacklinks(target: DocTarget) {
  return useQuery({
    queryKey: linksKey(target, BACKLINKS),
    queryFn: () => linksApi.backlinks(target),
  });
}

export function useExternalLinks(target: DocTarget) {
  return useQuery({
    queryKey: linksKey(target, EXTERNAL_LINKS),
    queryFn: () => linksApi.externalLinks(target),
  });
}

export function useExternalLinkEdits(target: DocTarget) {
  const invalidate = useInvalidate();
  const onSettled = () => invalidate(linksKey(target, EXTERNAL_LINKS));
  const add = useMutation({
    mutationFn: (url: string) => linksApi.addExternalLink(target, url),
    onSettled,
  });
  const remove = useMutation({
    mutationFn: (linkId: string) => linksApi.removeExternalLink(target, linkId),
    onSettled,
  });
  return { add, remove };
}
