import { removeSecrets } from '@polaris/doc-model';
import type { FixedDevDocKind } from '@polaris/schema';
import type * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** 협업 서버의 로컬 변경 표시. 저장 직전에 쓰므로 저장을 다시 예약하지 않는다 */
const REPAIR_ORIGIN = { source: 'local', skipStoreHooks: true } as const;

const REPAIRS: Partial<
  Record<FixedDevDocKind, (doc: Y.Doc, origin: unknown) => void>
> = { architecture: removeSecrets, environment: removeSecrets };

/**
 * 저장 검증 전에 비밀 값을 지운다: 명령이 막지 않는 긴 글, 명령을 거치지 않고 협업 연결로 들어온 칸,
 * 정상 명령 두 개가 동시에 합쳐져 생긴 비밀 변수의 예시. 거부하면 그 문서의 다른 편집까지 저장되지 않는다.
 * 그 밖의 잘못된 값은 고치지 않고 검증이 거부한다(S-6)
 */
export function repairDocument(
  { fixedKind }: Pick<StoreTarget, 'fixedKind'>,
  doc: Y.Doc,
): void {
  if (fixedKind) {
    REPAIRS[fixedKind]?.(doc, REPAIR_ORIGIN);
  }
}
