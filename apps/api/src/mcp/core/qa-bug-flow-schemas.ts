import {
  CommentQaBugInput,
  FixQaBugInput,
  NeedsReproQaBugInput,
  ProjectKey,
  QaBugSeq,
} from '@polaris/schema';
import { z } from 'zod';

export const BugTarget = {
  projectKey: ProjectKey,
  bugId: z.uuid().optional(),
  seq: QaBugSeq.optional(),
  bugKey: z.string().trim().min(1).optional().describe('예: BUG-1'),
};

export const ListQaBugAssigneesInput = z.strictObject({
  projectKey: ProjectKey,
});

export const StartQaBugFixInput = z.strictObject(BugTarget);

/** via는 서버가 연결 이름으로 채워 입력에서 제외 */
export const RecordQaBugFixInput = z.strictObject({
  ...BugTarget,
  cause: FixQaBugInput.shape.cause.describe(
    '원인. 버그(bug)는 필수, 개선 제안(improvement)은 선택',
  ),
  action: FixQaBugInput.shape.action.describe('실제로 고친 내용'),
  extraAction: FixQaBugInput.shape.extraAction.describe('추가 조치'),
  deploy: FixQaBugInput.shape.deploy.describe('수정이 들어간 배포나 빌드'),
  links: FixQaBugInput.shape.links.describe(
    '수정한 브랜치(branch · devBranchId)나 GitHub PR(github_pr · url)',
  ),
  verifierId: FixQaBugInput.shape.verifierId.describe(
    '2차 테스트를 요청할 팀원. 생략하면 보고한 사람',
  ),
});

export const RequestQaBugReproInput = z.strictObject({
  ...BugTarget,
  reason: NeedsReproQaBugInput.shape.reason.describe(
    'not_reproducible 재현 불가, missing_info 정보 부족',
  ),
  memo: NeedsReproQaBugInput.shape.memo.describe(
    '보고한 사람이 보완해야 할 내용',
  ),
});

export const CreateQaBugCommentInput = z.strictObject({
  ...BugTarget,
  body: CommentQaBugInput.shape.body.describe(
    '댓글. @[이름](mention:사용자ID)로 팀원을 부르면 알림이 간다',
  ),
});
