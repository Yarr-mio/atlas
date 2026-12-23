import type { LinkView } from '@polaris/doc-model';
import {
  type ContractDoc,
  type ContractItem,
  type ContractKind,
  type ContractReview,
  LinkReviewReason,
  type LinkReview,
} from '@polaris/schema';
import { targetKey } from '@/editors/links/lib/link-rows';

/** 이은 엔드포인트 · 테이블 한 줄: Y.Doc 연결 + 투영된 항목 + "바뀜" 배지 */
export interface ContractRowView {
  readonly link: LinkView;
  readonly kind: ContractKind | null;
  /** 지운 항목은 마지막 이름. 투영에 없으면 '' */
  readonly name: string;
  readonly deleted: boolean;
  readonly devDocId: string;
  readonly docTitle: string;
  /** 그 공통 문서 담당의 이름 */
  readonly owners: readonly string[];
  /** 확인하지 않은 계약 변경. 없으면 null */
  readonly review: ContractReview | null;
}

/** 엔드포인트 · 테이블이 든 공통 문서로 단 연결인지 */
export function isContractLink(
  link: Pick<LinkView, 'targetDocument'>,
  docs: readonly ContractDoc[],
): boolean {
  return docs.some(({ documentId }) => documentId === link.targetDocument);
}

export const contractKey = ({ link }: Pick<ContractRowView, 'link'>) =>
  targetKey(link.targetDocument, link.targetItem);

export const isContractReview = (
  review: LinkReview,
): review is ContractReview =>
  review.reason === LinkReviewReason.enum.contract_changed;

const isReviewOf = (review: ContractReview, link: LinkView) =>
  review.itemKey === link.source &&
  review.changed.documentId === link.targetDocument &&
  review.changed.itemKey === link.targetItem;

function rowOf(
  link: LinkView,
  doc: ContractDoc,
  item: ContractItem | undefined,
  reviews: readonly LinkReview[],
): ContractRowView {
  return {
    link,
    kind: item?.kind ?? null,
    name: item?.label ?? '',
    deleted: item?.deleted ?? true,
    devDocId: doc.devDocId,
    docTitle: doc.title,
    owners: doc.owners.map(({ name }) => name),
    review:
      reviews
        .filter(isContractReview)
        .find((review) => isReviewOf(review, link)) ?? null,
  };
}

/** 한 항목의 연결 가운데 엔드포인트 · 테이블로 단 것. 두 사람이 동시에 달아 겹친 연결은 한 줄로 */
export function contractRows(
  links: readonly LinkView[],
  docs: readonly ContractDoc[],
  reviews: readonly LinkReview[],
): ContractRowView[] {
  const rows = new Map<string, ContractRowView>();
  for (const link of links) {
    const doc = docs.find(
      ({ documentId }) => documentId === link.targetDocument,
    );
    if (doc && !rows.has(contractKey({ link }))) {
      const item = doc.items.find(({ itemKey }) => itemKey === link.targetItem);
      rows.set(contractKey({ link }), rowOf(link, doc, item, reviews));
    }
  }
  return [...rows.values()];
}
