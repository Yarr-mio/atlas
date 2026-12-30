import { HttpStatus } from '@nestjs/common';
import { readablePrdBody } from '@polaris/doc-model';
import {
  type DocumentInverseOp,
  ErrorCode,
  PlanningKind,
  PlanningWritePolicy,
  type PrdNode,
  ProposalOpKind,
  type StoredDocumentType,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  changeKindOf,
  type FieldChange,
  filledText,
} from '@/modules/document/content-change.ts';
import { itemFieldChanges } from '@/modules/document/item-field-changes.ts';
import {
  createsGoDirect,
  editsGoDirect,
} from '@/modules/project/project-settings.ts';

const POLICY_DENIED =
  '이 프로젝트의 AI 쓰기 정책에서는 이 변경을 바로 되돌릴 수 없습니다. 사람에게 되돌리기를 요청하세요.';

const InverseKind = {
  ItemDelete: 'ydoc_item_delete',
  LinkDelete: 'ydoc_link_delete',
  ItemRestore: 'ydoc_item_restore',
  InfoRestore: 'prd_info_restore',
  SectionRestore: 'prd_section_restore',
  CellRestore: 'policy_cell_restore',
} as const;

/** 되돌릴 변경이 고친 칸의 전 · 후. 칸을 고친 변경이 아니면 빈 목록 */
function editedFields(op: DocumentInverseOp): FieldChange[] {
  switch (op.kind) {
    case InverseKind.ItemRestore:
      return itemFieldChanges(op.previousFields.type, {
        before: op.previousFields,
        after: op.afterFields ?? {},
      });
    case InverseKind.InfoRestore:
      return [
        {
          before: filledText(op.previousValue),
          after: filledText(op.afterValue),
        },
      ];
    case InverseKind.SectionRestore:
      return [
        {
          before: readablePrdBody(op.previousBlocks as PrdNode[]),
          after: readablePrdBody((op.afterBlocks ?? []) as PrdNode[]),
        },
      ];
    case InverseKind.CellRestore:
      return [
        {
          before: filledText(op.previousText),
          after: filledText(op.afterText),
        },
      ];
    default:
      return [];
  }
}

type ItemRestore = Extract<
  DocumentInverseOp,
  { kind: typeof InverseKind.ItemRestore }
>;

const wasStart = ({ previousFields }: ItemRestore) =>
  previousFields.start === true;
const becameStart = ({ previousFields, afterFields }: ItemRestore) =>
  previousFields.start !== true && afterFields?.start === true;

/** 시작 화면은 문서에 하나라, 다른 프레임에서 옮겨 왔으면 빈 곳을 채운 것이 아니라 수정이다(#518) */
function movesStart(
  op: DocumentInverseOp,
  ops: readonly DocumentInverseOp[],
): boolean {
  return (
    op.kind === InverseKind.ItemRestore &&
    becameStart(op) &&
    ops.some(
      (other) => other.kind === InverseKind.ItemRestore && wasStart(other),
    )
  );
}

/** 되돌릴 변경이 추가였는지. 새 항목을 더했거나 빈 칸을 채운 것(배지 · 쓰기 정책과 같은 기준) */
function undoesCreate(
  op: DocumentInverseOp,
  ops: readonly DocumentInverseOp[],
): boolean {
  return (
    op.kind === InverseKind.ItemDelete ||
    op.kind === InverseKind.LinkDelete ||
    (changeKindOf(editedFields(op)) === ProposalOpKind.enum.create &&
      !movesStart(op, ops))
  );
}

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
      undoesCreate(op, ops) ? createsGoDirect(policy) : editsGoDirect(policy),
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
