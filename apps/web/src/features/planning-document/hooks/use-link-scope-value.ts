import { useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { useMemo } from 'react';
import type { LinkDestination, LinkScope } from '@/editors/links';
import { useProject } from '@/features/project';

/**
 * 기획 문서 화면의 연결 범위(TR-1 · TR-2): 프로젝트 · 이 문서와, 항목으로 가는 주소
 * `/w/:ws/p/:projectKey/planning/:kind?anchor=<항목>`(0절 주소). 화면 설계는 그 주소에서 캔버스로 연다
 */
export function useLinkScopeValue(documentId: string): LinkScope {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const { data: project } = useProject(ws, projectKey);
  const navigate = useNavigate();
  const router = useRouter();
  const projectId = project?.id ?? null;
  return useMemo(() => {
    const location = ({ documentKind, itemKey }: LinkDestination) =>
      ({
        to: '/w/$ws/p/$projectKey/planning/$kind',
        params: { ws, projectKey, kind: documentKind },
        search: { anchor: itemKey },
      }) as const;
    return {
      ws,
      projectKey,
      projectId,
      documentId,
      hrefOf: (destination) => router.buildLocation(location(destination)).href,
      open: (destination) => void navigate(location(destination)),
    };
  }, [ws, projectKey, projectId, documentId, router, navigate]);
}
