import type { INestApplication } from '@nestjs/common';
import {
  DOCUMENT_STORE_STEPS,
  type DocumentStoreStep,
  type StoreSlot,
} from '@/modules/document/document-store-steps.ts';

export interface StoreFailures {
  /** 이 문서의 다음 저장 시도를 count번 실패시키고, 지금까지 실패한 수를 0으로 되돌린다 */
  failNext(documentId: string, count: number): void;
  /** 지금까지 실패한 저장 시도 수 */
  failed(): number;
}

/** 실제 앱의 저장 트랜잭션에 정한 만큼 실패하는 단계를 끼운다 */
export function injectStoreFailures(app: INestApplication): StoreFailures {
  let target = '';
  let left = 0;
  let failed = 0;
  const steps =
    app.get<Record<StoreSlot, DocumentStoreStep[]>>(DOCUMENT_STORE_STEPS);
  steps.history.push({
    name: 'store-failures',
    run: (input) => {
      if (input.target.documentId !== target || left === 0) {
        return Promise.resolve();
      }
      left -= 1;
      failed += 1;
      return Promise.reject(new Error('DB 장애'));
    },
  });
  return {
    failNext(documentId, count) {
      target = documentId;
      left = count;
      failed = 0;
    },
    failed: () => failed,
  };
}
