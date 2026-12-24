import {
  AnchorKind,
  type ContractDoc,
  type LinkIncoming,
  type LinkTarget,
} from '@polaris/schema';
import { ANCHOR_KIND_LABEL, targetName } from '@/editors/links/lib/link-labels';
import { targetKey } from '@/editors/links/lib/link-rows';

/** 엔드포인트 · 테이블 항목 id → 그것을 이은 기획 항목 */
export type ContractSources = ReadonlyMap<string, readonly LinkTarget[]>;

/** 그 공통 문서에 살아 있는 엔드포인트 · 테이블의 항목 id. 문서가 목록에 없으면 빈 목록 */
export function contractKeys(
  docs: readonly ContractDoc[],
  documentId: string,
): string[] {
  const doc = docs.find((candidate) => candidate.documentId === documentId);
  return (doc?.items ?? [])
    .filter((item) => !item.deleted)
    .map((item) => item.itemKey);
}

/** 두 사람이 동시에 이어 겹친 연결 · 같은 항목을 한 번만 */
export function uniqueTargets(targets: readonly LinkTarget[]): LinkTarget[] {
  return [
    ...new Map(
      targets.map((target) => [
        targetKey(target.documentId, target.itemKey),
        target,
      ]),
    ).values(),
  ];
}

/** 들어온 연결을 엔드포인트 · 테이블별로 묶는다 */
export function contractSources(
  incoming: readonly LinkIncoming[],
): ContractSources {
  const byItem = new Map<string, LinkTarget[]>();
  for (const { target, source } of incoming) {
    const sources = byItem.get(target.itemKey) ?? [];
    byItem.set(target.itemKey, uniqueTargets([...sources, source]));
  }
  return byItem;
}

/** 살아 있는 기획 항목 수. 같은 항목은 한 번만 센다 */
export function liveCount(targets: readonly LinkTarget[]): number {
  return uniqueTargets(targets).filter((target) => !target.deleted).length;
}

/** "FR · 화면 2곳에서 연결"(D12 · D13) */
export const linkedFrom = (count: number) => `FR · 화면 ${count}곳에서 연결`;

const REQUIREMENT_PREFIX = 'PRD';

/** 칩 글(D12): `PRD FR-12 · 공고 저장` · `화면 S-04 · 저장 목록` */
export function sourceName(source: LinkTarget): string {
  const prefix =
    source.kind === AnchorKind.enum.requirement
      ? REQUIREMENT_PREFIX
      : ANCHOR_KIND_LABEL[source.kind];
  return `${prefix} ${targetName(source)}`;
}
