import { useMemo } from 'react';
import { useDevDocOptions } from '@/editors/links/dev/hooks/use-dev-doc-options';
import { matchDevDocs } from '@/editors/links/dev/lib/dev-doc-options';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import { useLinkCandidates } from '@/editors/links/hooks/use-link-candidates';
import {
  type CandidateView,
  mergeCandidates,
} from '@/editors/links/lib/candidates';
import {
  ALL_KINDS,
  DEV_DOC_KIND,
  type KindChoice,
} from '@/editors/links/lib/link-labels';

const NONE = [] as const;

/** 서버에 물을 유형: 전체는 null, 개발 문서만이면 묻지 않는다(undefined) */
function serverKind(kind: KindChoice) {
  if (kind === DEV_DOC_KIND) {
    return undefined;
  }
  return kind === ALL_KINDS ? null : kind;
}

export interface CandidateInput {
  kind: KindChoice;
  q: string;
  /** "전체"에 개발 문서도 넣을지 */
  withDevDocs: boolean;
  /** 뺄 대상(targetKey): 자기 자신 · 이미 연결한 것 */
  hidden: ReadonlySet<string>;
}

/** 고른 유형의 후보: 기획 항목은 서버에서, 개발 문서는 받아 둔 트리에서 찾는다. 받기 전이면 undefined */
export function useCandidates(
  project: LinkProject,
  { kind, q, withDevDocs, hidden }: CandidateInput,
): CandidateView[] | undefined {
  const devDocOnly = kind === DEV_DOC_KIND;
  const devDocs = devDocOnly || (kind === ALL_KINDS && withDevDocs);
  const targets = useLinkCandidates(project, serverKind(kind), q);
  const options = useDevDocOptions(project, devDocs);
  return useMemo(
    () =>
      mergeCandidates(
        devDocOnly ? NONE : targets,
        devDocs ? options && matchDevDocs(options, q) : NONE,
        hidden,
      ),
    [devDocOnly, devDocs, targets, options, q, hidden],
  );
}
