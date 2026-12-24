import type { ContractKind } from '@polaris/schema';

/** 연결 패널 왼쪽 칸(C01-1) */
export const CONTRACT_ROW_LABEL: Readonly<Record<ContractKind, string>> = {
  endpoint: 'API',
  erd_table: '테이블',
};

/** 유형 고르기 · 후보 설명 */
export const CONTRACT_KIND_LABEL: Readonly<Record<ContractKind, string>> = {
  endpoint: 'API 엔드포인트',
  erd_table: 'ERD 테이블',
};

/** 배지(CD-9) */
export const CONTRACT_CHANGED_LABEL: Readonly<Record<ContractKind, string>> = {
  endpoint: 'API가 바뀜',
  erd_table: '테이블이 바뀜',
};
