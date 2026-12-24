import type { ContractDoc, ContractDocList } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { devLinkApi } from '@/editors/links/dev/api/dev-link-api';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import { wsKeys } from '@/shared/query/keys';

const CONTRACTS = 'contracts';

/** select는 같은 함수여야 다시 계산하지 않는다 */
const selectDocs = ({ docs }: ContractDocList) => docs;

/**
 * 프로젝트의 API 명세 · ERD와 그 엔드포인트 · 테이블(CD-8). 공통 문서가 저장되거나(projection) 담당이 바뀌면(dev_doc)
 * SSE가 wsKeys.devStatus 앞부분으로 무효화한다
 */
export function useContractDocsQuery(
  { ws, projectKey, projectId }: LinkProject,
  enabled = true,
) {
  return useQuery({
    queryKey: [...wsKeys.devStatus(ws, projectId ?? projectKey), CONTRACTS],
    queryFn: () => devLinkApi.contracts(ws, projectKey),
    select: selectDocs,
    enabled,
  });
}

/** 위 목록만. 받기 전이면 undefined */
export function useContractDocs(
  project: LinkProject,
  enabled = true,
): readonly ContractDoc[] | undefined {
  return useContractDocsQuery(project, enabled).data;
}
