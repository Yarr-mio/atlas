import { useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { useMemo } from 'react';
import type { LinkDestination, LinkScope } from '@/editors/links';
import { keepReturnItem } from '@/features/link-scope/lib/return-item';
import { useProject } from '@/features/project';

/**
 * 연결을 따라가는 화면(기획 문서 · 공통 문서)의 연결 범위(TR-1 · TR-2): 프로젝트 · 이 문서와, 항목으로 가는 주소
 * `/w/:ws/p/:projectKey/planning/:kind?anchor=<항목>`(0절 주소). 화면 설계는 그 주소에서 캔버스로 연다.
 * 떠날 때 보던 항목을 지금 방문 기록에 남겨, 뒤로 오면 그 화면이 useReturnItem으로 다시 연다.
 * 개발 문서는 문서 화면으로 가고, 엔드포인트 · 테이블은 `[[문서#이름]]`처럼 `?heading=`으로 그 항목을 연다
 */
export function useLinkScopeValue(documentId: string): LinkScope {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const { data: project } = useProject(ws, projectKey);
  const navigate = useNavigate();
  const router = useRouter();
  const projectId = project?.id ?? null;
  return useMemo(() => {
    const location = (destination: LinkDestination) =>
      'devDocId' in destination
        ? ({
            to: '/w/$ws/p/$projectKey/docs/$devDocId',
            params: { ws, projectKey, devDocId: destination.devDocId },
            search:
              destination.heading === undefined
                ? {}
                : { heading: destination.heading },
          } as const)
        : ({
            to: '/w/$ws/p/$projectKey/planning/$kind',
            params: { ws, projectKey, kind: destination.documentKind },
            search: { anchor: destination.itemKey },
          } as const);
    return {
      ws,
      projectKey,
      projectId,
      documentId,
      hrefOf: (destination) => router.buildLocation(location(destination)).href,
      open: (destination, from) => {
        if (from !== null) {
          keepReturnItem(router.history, from);
        }
        void navigate(location(destination));
      },
      settle: (itemId) => {
        const { returnItem } = router.history.location.state;
        if (returnItem !== undefined && returnItem !== itemId) {
          keepReturnItem(router.history, itemId);
        }
      },
    };
  }, [ws, projectKey, projectId, documentId, router, navigate]);
}
