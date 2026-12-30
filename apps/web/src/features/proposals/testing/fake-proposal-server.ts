import {
  type DocumentProposalItem,
  type DocumentProposalStatus,
  ErrorCode,
  type RevertiblePlanningChangeList,
} from '@polaris/schema';
import {
  DOC_ID,
  seedChanges,
  seedProposals,
} from '@/features/proposals/testing/proposal-seed';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

export const PROPOSALS_PATH = `/workspaces/polaris/projects/ATLAS/documents/${DOC_ID}/proposals`;
export const CHANGES_PATH = `${PROPOSALS_PATH}/revertible-changes`;
export const decisionPath = (id: string, decision: 'accept' | 'reject') =>
  `${PROPOSALS_PATH}/${id}/${decision}`;
export const revertPath = (changeId: string) =>
  `${PROPOSALS_PATH}/changes/${changeId}/revert`;

/** 서버(accept-proposal.helper.ts의 PROPOSAL_CONFLICT)가 주는 문구 그대로 */
export const CONFLICT_DETAIL =
  '제안한 뒤 문서가 바뀌어 수락할 수 없습니다. 지금 문서를 확인하고 제안을 거절하세요. 아직 필요한 변경이면 다시 요청하세요.';
export const ALREADY_RESOLVED = '이미 처리된 제안입니다.';
export const START_REASON = "시작 화면이 이미 '홈' 프레임으로 정해졌습니다";

const REVERTED_AT = '2026-12-24T00:05:00.000Z';
const NOT_FOUND: ApiReply = { status: HttpStatus.NotFound };

const conflictReply = (code: ErrorCode, detail: string): ApiReply => ({
  status: HttpStatus.Conflict,
  body: { code, detail },
});

/** 제안 API를 흉내 낸다. 수락 · 거절 · 되돌리기 결과는 다음 목록에 반영된다 */
export class FakeProposalServer {
  changes: RevertiblePlanningChangeList = seedChanges();
  private proposals: readonly DocumentProposalItem[] = seedProposals().items;
  private readonly conflictOnAccept = new Set<string>();

  readonly reply = ({ method, path }: ApiCall): ApiReply => {
    if (method === HttpMethod.Post) {
      return this.replyPost(path);
    }
    if (path === PROPOSALS_PATH) {
      const items = [...this.proposals];
      return { body: { items, openCount: items.length } };
    }
    return path === CHANGES_PATH ? { body: this.changes } : NOT_FOUND;
  };

  patchProposal(id: string, patch: Partial<DocumentProposalItem>): void {
    this.proposals = this.proposals.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    );
  }

  /** 충돌하지 않은 열린 제안으로 되돌린다 */
  openProposal(id: string, intent: string): void {
    this.patchProposal(id, {
      status: 'open',
      conflicted: false,
      conflictAnchors: [],
      conflictReasons: [],
      intent,
    });
  }

  markConflicted(id: string): void {
    this.patchProposal(id, {
      status: 'conflicted',
      conflicted: true,
      conflictAnchors: ['screens:start'],
      conflictReasons: [START_REASON],
    });
  }

  /** 이 제안을 수락하면 409를 주고 충돌로 바꾼다 */
  failAcceptWithConflict(id: string): void {
    this.conflictOnAccept.add(id);
  }

  /** 다른 사람이 먼저 처리한 제안. 서버는 409를 주고 다음 목록에서 뺀다 */
  replyAlreadyResolved(id: string): ApiReply {
    this.patchProposal(id, { status: 'accepted' });
    return conflictReply(ErrorCode.ProposalNotOpen, ALREADY_RESOLVED);
  }

  private replyPost(path: string): ApiReply {
    const accepted = this.proposals.find(
      ({ id }) => path === decisionPath(id, 'accept'),
    );
    if (accepted) {
      return this.accept(accepted.id);
    }
    const rejected = this.proposals.find(
      ({ id }) => path === decisionPath(id, 'reject'),
    );
    if (rejected) {
      return this.resolve(rejected.id, 'rejected');
    }
    const change = this.changes.items.find(
      ({ changeId }) => path === revertPath(changeId),
    );
    return change ? this.revert(change.changeId) : NOT_FOUND;
  }

  private accept(id: string): ApiReply {
    if (this.conflictOnAccept.has(id)) {
      this.markConflicted(id);
      return conflictReply(ErrorCode.ProposalConflict, CONFLICT_DETAIL);
    }
    return this.resolve(id, 'accepted');
  }

  private resolve(id: string, status: DocumentProposalStatus): ApiReply {
    this.patchProposal(id, { status, conflicted: false });
    return { body: { proposalId: id, status, changeId: null } };
  }

  private revert(changeId: string): ApiReply {
    this.changes = {
      items: this.changes.items.map((change) =>
        change.changeId === changeId
          ? { ...change, revertedAt: REVERTED_AT }
          : change,
      ),
    };
    return {
      body: {
        changeId,
        documentId: DOC_ID,
        revertedAt: REVERTED_AT,
        newChangeId: null,
        rev: 'rev-2',
      },
    };
  }
}
