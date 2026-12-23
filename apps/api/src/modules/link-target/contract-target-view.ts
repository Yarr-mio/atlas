import {
  ContractKind,
  type ContractTarget,
  type StoredAnchorKind,
} from '@polaris/schema';

/** 엔드포인트 · 테이블로 보여 줄 anchor 칸(link-review · change-notice도 쓴다) */
export const CONTRACT_SELECT = {
  itemKey: true,
  kind: true,
  label: true,
  document: { select: { id: true, devDocId: true } },
} as const;

export interface ContractRow {
  itemKey: string;
  kind: StoredAnchorKind;
  label: string;
  document: { id: string; devDocId: string | null } | null;
}

/** 공통 문서의 엔드포인트 · 테이블이면 연결 대상, 그 밖의 anchor면 null */
export function toContractTarget({
  itemKey,
  kind,
  label,
  document,
}: ContractRow): ContractTarget | null {
  const contractKind = ContractKind.safeParse(kind);
  return contractKind.success && document?.devDocId
    ? {
        documentId: document.id,
        itemKey,
        kind: contractKind.data,
        label,
        devDocId: document.devDocId,
      }
    : null;
}
