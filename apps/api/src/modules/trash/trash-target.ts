import type { Action } from '@polaris/policy';
import type { TrashKind } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

/** 대상 구현이 휴지통 트랜잭션 안에서 쓰는 테이블. 대상 종류가 늘면 그 테이블을 더한다 */
export type TrashClient = Pick<
  TenantClient,
  | 'document'
  | 'documentContent'
  | 'trashItem'
  | 'auditLog'
  | 'devDoc'
  | 'anchor'
  | 'issue'
  | '$queryRaw'
>;

export interface TrashTargetRef {
  projectId: string;
  targetId: string;
}

/**
 * 휴지통에 넣을 수 있는 대상 종류 하나(저장 S-12). 개발 문서(W11) · 이슈(W13)가 구현해 TrashTargets에 등록한다.
 * 세 메서드 모두 휴지통 서비스의 트랜잭션 안에서 불리고, 휴지통 항목 · 감사 로그 · SSE는 서비스가 맡는다
 */
export interface TrashTarget {
  readonly kind: TrashKind;
  /** 옮기기 권한 */
  readonly trashAction: Action;
  /** 복원 권한. 영구 삭제는 모든 종류가 trash.purge */
  readonly restoreAction: Action;
  /** 대상을 지운 상태로 바꾸고 이름을 돌려준다. 그 프로젝트에 없거나 이미 지웠으면 null */
  moveToTrash(
    tx: TrashClient,
    ref: TrashTargetRef,
    at: Date,
  ): Promise<string | null>;
  restore(tx: TrashClient, ref: TrashTargetRef): Promise<void>;
  /** 행을 지우고 함께 지운 대상 id(자신 포함)를 돌려준다. 그 id의 휴지통 항목은 서비스가 지운다 */
  purge(tx: TrashClient, ref: TrashTargetRef): Promise<string[]>;
}
