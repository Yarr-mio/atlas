import { ContractKind, LinkTargetKind } from '@polaris/schema';
import { useMemo } from 'react';
import { useContractDocs } from '@/editors/links/dev/hooks/use-contract-docs';
import { useDevDocOptions } from '@/editors/links/dev/hooks/use-dev-doc-options';
import { matchDevDocs } from '@/editors/links/dev/lib/dev-doc-options';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import { useLinkCandidates } from '@/editors/links/hooks/use-link-candidates';
import {
  type CandidateView,
  contractCandidates,
  devDocCandidate,
  mergeCandidates,
  planningCandidate,
} from '@/editors/links/lib/candidates';
import {
  ALL_KINDS,
  DEV_DOC_KIND,
  type KindChoice,
} from '@/editors/links/lib/link-labels';

const NONE = [] as const;

/** 서버에 물을 유형: 전체는 null, 기획 항목이 아니면 묻지 않는다(undefined) */
function serverKind(kind: KindChoice): LinkTargetKind | null | undefined {
  return kind === ALL_KINDS ? null : LinkTargetKind.safeParse(kind).data;
}

export interface CandidateInput {
  kind: KindChoice;
  q: string;
  /** 고를 수 있는 유형. "전체"는 이 가운데서 찾는다 */
  choices: readonly KindChoice[];
  /** 뺄 대상(targetKey): 자기 자신 · 이미 연결한 것 */
  hidden: ReadonlySet<string>;
}

/**
 * 고른 유형의 후보: 기획 항목은 서버에서, 개발 문서 · 엔드포인트 · 테이블은 받아 둔 목록에서 찾는다.
 * 받기 전이면 undefined
 */
export function useCandidates(
  project: LinkProject,
  { kind, q, choices, hidden }: CandidateInput,
): CandidateView[] | undefined {
  const picked = kind === ALL_KINDS ? choices : [kind];
  const devDocs = picked.includes(DEV_DOC_KIND);
  const contracts = picked.some((item) => ContractKind.safeParse(item).success);
  const asked = serverKind(kind);
  const targets = useLinkCandidates(project, asked, q);
  const options = useDevDocOptions(project, devDocs);
  const contractDocs = useContractDocs(project, contracts);
  return useMemo(() => {
    const contractKinds = ContractKind.options.filter(
      (item) => kind === ALL_KINDS || kind === item,
    );
    return mergeCandidates(
      [
        asked === undefined ? NONE : targets?.map(planningCandidate),
        devDocs
          ? options && matchDevDocs(options, q).map(devDocCandidate)
          : NONE,
        contracts
          ? contractDocs && contractCandidates(contractDocs, contractKinds, q)
          : NONE,
      ],
      hidden,
    );
  }, [
    asked,
    targets,
    devDocs,
    options,
    contracts,
    contractDocs,
    kind,
    q,
    hidden,
  ]);
}
