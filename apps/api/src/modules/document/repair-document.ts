import { clearSecretExamples } from '@polaris/doc-model';
import type { FixedDevDocKind } from '@polaris/schema';
import type * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** 협업 서버의 로컬 변경 표시. 저장 직전에 쓰므로 저장을 다시 예약하지 않는다 */
const REPAIR_ORIGIN = { source: 'local', skipStoreHooks: true } as const;

const REPAIRS: Partial<
  Record<FixedDevDocKind, (doc: Y.Doc, origin: unknown) => void>
> = { environment: clearSecretExamples };

/**
 * 저장 검증 전에, 정상 명령 두 개가 동시에 합쳐져 생긴 어긋남을 고친다. 거부하면 그 문서의 다른 편집까지
 * 저장되지 않는다. 명령을 거치지 않은 잘못된 값은 고치지 않고 검증이 거부한다(S-6)
 */
export function repairDocument(
  { fixedKind }: Pick<StoreTarget, 'fixedKind'>,
  doc: Y.Doc,
): void {
  if (fixedKind) {
    REPAIRS[fixedKind]?.(doc, REPAIR_ORIGIN);
  }
}
