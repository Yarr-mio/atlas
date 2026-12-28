import type { AnchorProjection } from '@polaris/doc-model';
import type {
  DocumentContent,
  DocumentInversePayload,
  FixedDocItemKind,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';

/** 저장 시 추가로 남길 작성자(에이전트 경유 포함) */
export interface StoreActor {
  userId: string;
  viaGrantId?: string | null;
}

/** 저장 트랜잭션에 함께 실어 보낼 이력/역연산 메타 */
export interface StoreMeta {
  actor?: StoreActor;
  inverseOps?: DocumentInversePayload;
  /** 이력을 남기지 않는 기획 문서여도 이 저장은 남긴다(에이전트의 되돌리기처럼 역연산이 없는 쓰기) */
  keepRecord?: boolean;
  /** 변경 직전 미리 풀어 둔 문서 내용. 넘기면 DB previous.state 재조회와 Y.Doc 재디코딩을 생략한다 */
  previousContent?: DocumentContent | null;
  onChangeCreated?: (changeId: string) => void;
  /** 저장 시 1회 계산한 contentHash를 호출자에게 돌려준다(중복 해싱 방지) */
  onStored?: (stored: { contentHash: string }) => void;
}

/** 저장 트랜잭션 안의 클라이언트 */
export type StoreTx = Omit<
  TenantClient,
  '$transaction' | '$connect' | '$disconnect' | '$on' | '$extends'
>;

/** 검증을 통과한 저장 한 번의 입력. 다시 시도해도 같은 값이다 */
export interface StoreInput {
  target: StoreTarget;
  /** Zod 검증을 통과한 JSON */
  content: DocumentContent;
  /** 공통 고정 문서의 anchor. 큰 명세의 계산이 트랜잭션 시간을 쓰지 않게 먼저 구한다. 다른 문서는 빈 목록 */
  fixedAnchors: readonly AnchorProjection<FixedDocItemKind>[];
  /** 방금 document_content에 쓴 Y.Doc 상태 */
  state: Uint8Array<ArrayBuffer>;
  /** 직전 저장 뒤 업데이트를 보낸 사용자 ID(L2) */
  authors: readonly string[];
  /** 에이전트 경유 작성자 · 역연산 · 생성된 changeId 콜백(W14-04) */
  meta?: StoreMeta;
}

/** 트랜잭션 안 단계의 입력 */
export interface StoreStepInput extends StoreInput {
  /** 이번 상태로 덮어쓰기 전에 저장돼 있던 Y.Doc 상태. 처음 저장이면 null */
  previousState: Uint8Array | null;
}

/** 저장 트랜잭션에 끼우는 단계. 실패하면 트랜잭션 전체가 되돌아가고 다시 시도된다 */
export interface DocumentStoreStep {
  readonly name: string;
  /** true를 돌려주면 커밋 전 previousState(bytea)를 DB에서 조회한다 */
  needsPreviousState?(input: StoreInput): boolean;
  run(input: StoreStepInput, tx: StoreTx): Promise<void>;
  /** 저장 트랜잭션이 커밋된 뒤 한 번 부른다. SSE 발행처럼 트랜잭션 밖에서 할 일(ST-11) */
  afterCommit?(input: StoreInput): void;
}

/** 상태 저장 뒤 이 순서로 돈다: 투영(W03-04) → L2 변경 이력(W03-05) */
export const STORE_SLOTS = ['projection', 'history'] as const;
export type StoreSlot = (typeof STORE_SLOTS)[number];

export type DocumentStoreSteps = Readonly<
  Record<StoreSlot, readonly DocumentStoreStep[]>
>;

/** 자리마다 끼운 단계. 뒤 작업은 document.module.ts의 이 provider에 단계를 더한다 */
export const DOCUMENT_STORE_STEPS = Symbol('DOCUMENT_STORE_STEPS');
