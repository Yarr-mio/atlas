import { HttpStatus } from '@nestjs/common';
import {
  type DocumentInverseOp,
  ErrorCode,
  PlanningKind,
  PlanningWritePolicy,
  type StoredDocumentType,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  createsGoDirect,
  editsGoDirect,
} from '@/modules/project/project-settings.ts';

const POLICY_DENIED =
  '이 프로젝트의 AI 쓰기 정책에서는 이 변경을 바로 되돌릴 수 없습니다. 사람에게 되돌리기를 요청하세요.';

/** 더한 것을 되돌리는 역연산. 나머지는 고치거나 지운 것을 되돌린다 */
const UNDO_CREATE_KINDS: ReadonlySet<DocumentInverseOp['kind']> = new Set([
  'ydoc_item_delete',
  'ydoc_link_delete',
]);

export interface AgentRevertRequest {
  userId: string;
  docType: StoredDocumentType;
  policy: PlanningWritePolicy;
  ops: readonly DocumentInverseOp[];
  /** 되돌릴 변경을 만든 사람과 에이전트 연결 */
  authors: readonly { userId: string; viaGrantId: string | null }[];
}

/**
 * 에이전트가 되돌려도 되는 변경인지. 개발 문서는 정책이 없어 늘 된다.
 * 기획 문서는 지금 정책에서 바로 반영할 수 있는 종류의 변경이고 자기 에이전트가 만든 것이어야 한다.
 * 모두 바로 반영이면 남의 변경도 고칠 수 있으므로 되돌리기도 막지 않는다
 */
function mayRevert(request: AgentRevertRequest): boolean {
  const { userId, docType, policy, ops, authors } = request;
  if (
    !PlanningKind.safeParse(docType).success ||
    policy === PlanningWritePolicy.enum.direct_all
  ) {
    return true;
  }
  const isOwn = authors.some(
    (author) => author.userId === userId && author.viaGrantId !== null,
  );
  return (
    isOwn &&
    ops.every((op) =>
      UNDO_CREATE_KINDS.has(op.kind)
        ? createsGoDirect(policy)
        : editsGoDirect(policy),
    )
  );
}

export function assertAgentMayRevert(request: AgentRevertRequest): void {
  if (!mayRevert(request)) {
    throw new AppError(
      ErrorCode.AgentPolicyDenied,
      HttpStatus.FORBIDDEN,
      POLICY_DENIED,
    );
  }
}
