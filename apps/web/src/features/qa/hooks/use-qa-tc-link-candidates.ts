import type { DevDocTree, LinkTarget, LinkTargetKind } from '@polaris/schema';
import { QaTcRowLinkKind } from '@polaris/schema';
import { useDevDocTree } from '@/features/dev-docs';
import { useQaTargetSearch } from '@/features/qa/hooks/use-qa-target-search';
import {
  QA_TC_DOC_LABEL,
  QA_TC_KIND_LABEL,
  QA_TC_LINK_ALL,
  QA_TC_LINK_BRANCH,
  QA_TC_LINK_DEV_DOC,
  type QaTcLinkCandidate,
} from '@/features/qa/lib/qa-tc-link-labels';

const UNNAMED = '이름 없음';

function planningKind(kind: string): LinkTargetKind | null {
  if (
    kind === QA_TC_LINK_ALL ||
    kind === QA_TC_LINK_DEV_DOC ||
    kind === QA_TC_LINK_BRANCH
  ) {
    return null;
  }
  return kind as LinkTargetKind;
}

function matchesQuery(text: string, q: string): boolean {
  return text.toLowerCase().includes(q.trim().toLowerCase());
}

function planningCandidates(
  items: readonly LinkTarget[],
  hidden: ReadonlySet<string>,
): QaTcLinkCandidate[] {
  return items
    .filter((item) => !item.deleted)
    .filter((item) => !hidden.has(`${item.documentId}:${item.itemKey}`))
    .map((item) => ({
      key: `${item.documentId}:${item.itemKey}`,
      label: item.label || UNNAMED,
      code: item.code,
      subtitle: `${QA_TC_DOC_LABEL[item.documentKind]} · ${QA_TC_KIND_LABEL[item.kind] ?? item.kind}`,
      link: {
        kind: QaTcRowLinkKind.planning,
        documentId: item.documentId,
        itemKey: item.itemKey,
      },
    }));
}

function docCandidates(
  tree: DevDocTree | undefined,
  hidden: ReadonlySet<string>,
  q: string,
): QaTcLinkCandidate[] {
  const docs = [
    ...(tree?.common ?? []),
    ...(tree?.branches.flatMap((branch) => branch.docs) ?? []),
  ];
  return docs
    .filter((doc) => !hidden.has(doc.id) && matchesQuery(doc.title, q))
    .map((doc) => ({
      key: doc.id,
      label: doc.title || UNNAMED,
      code: null,
      subtitle: '개발 문서',
      link: { kind: QaTcRowLinkKind.devDoc, devDocId: doc.id },
    }));
}

function branchCandidates(
  tree: DevDocTree | undefined,
  hidden: ReadonlySet<string>,
  q: string,
): QaTcLinkCandidate[] {
  return (tree?.branches ?? [])
    .filter((branch) => !hidden.has(branch.id) && matchesQuery(branch.name, q))
    .map((branch) => ({
      key: branch.id,
      label: branch.name || UNNAMED,
      code: null,
      subtitle: '개발 브랜치',
      link: { kind: QaTcRowLinkKind.branch, devBranchId: branch.id },
    }));
}

/** 연결 추가 후보: 기획 항목, 개발 문서, 개발 브랜치 */
export function useQaTcLinkCandidates({
  ws,
  projectKey,
  kind,
  q,
  hidden,
}: {
  ws: string;
  projectKey: string;
  kind: string;
  q: string;
  hidden: ReadonlySet<string>;
}) {
  const planning = kind !== QA_TC_LINK_DEV_DOC && kind !== QA_TC_LINK_BRANCH;
  const targets = useQaTargetSearch({
    ws,
    projectKey,
    q,
    kind: planningKind(kind),
    enabled: planning,
  });
  const tree = useDevDocTree(ws, projectKey);
  const items = candidateItems({
    kind,
    planning,
    hidden,
    q,
    targets: targets.data?.items ?? [],
    tree: tree.data,
  });
  return {
    items,
    loading: candidateLoading(
      kind,
      planning,
      targets.isPending,
      tree.isPending,
    ),
  };
}

function candidateItems({
  kind,
  planning,
  hidden,
  q,
  targets,
  tree,
}: {
  kind: string;
  planning: boolean;
  hidden: ReadonlySet<string>;
  q: string;
  targets: readonly LinkTarget[];
  tree: DevDocTree | undefined;
}): QaTcLinkCandidate[] {
  return [
    ...(planning ? planningCandidates(targets, hidden) : []),
    ...(kind === QA_TC_LINK_ALL || kind === QA_TC_LINK_DEV_DOC
      ? docCandidates(tree, hidden, q)
      : []),
    ...(kind === QA_TC_LINK_ALL || kind === QA_TC_LINK_BRANCH
      ? branchCandidates(tree, hidden, q)
      : []),
  ];
}

function candidateLoading(
  kind: string,
  planning: boolean,
  targetsPending: boolean,
  treePending: boolean,
): boolean {
  if (planning && targetsPending) {
    return true;
  }
  const needsTree =
    kind === QA_TC_LINK_ALL ||
    kind === QA_TC_LINK_DEV_DOC ||
    kind === QA_TC_LINK_BRANCH;
  return needsTree && treePending;
}
