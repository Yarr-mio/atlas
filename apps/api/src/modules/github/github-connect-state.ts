import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { AppError } from '@/common/errors/app-error.ts';
import { MINUTE_MS } from '@/common/time/durations.ts';
import { Database, type GitHubConnectStep } from '@/infra/prisma/index.ts';

const STATE_TTL_MINUTES = 15;
const STATE_INVALID_DETAIL =
  'GitHub 연결 요청이 만료되었거나 올바르지 않습니다. 프로젝트 설정에서 다시 시작해 주세요.';

/** 연결 요청이 가리키는 레포와 진행 단계 */
export interface ConnectRequest {
  workspaceId: string;
  repositoryId: string;
  sessionId: string;
  step: GitHubConnectStep;
}

function stateInvalid(): AppError {
  return new AppError(
    ErrorCode.GitHubStateInvalid,
    HttpStatus.BAD_REQUEST,
    STATE_INVALID_DETAIL,
  );
}

/** 연결 요청의 state: 시작한 세션에서 한 번만, 정해진 단계에서만 쓸 수 있다. DB에는 해시만 둔다 */
@Injectable()
export class GitHubConnectState {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  /** 새 state를 만든다. 이 팀의 기한이 지난 요청은 이때 지운다 */
  async issue(request: ConnectRequest): Promise<string> {
    const state = newRandomToken();
    const now = Date.now();
    const tenant = this.db.tenant(request.workspaceId);
    await tenant.gitHubConnectRequest.deleteMany({
      where: { expiresAt: { lt: new Date(now) } },
    });
    await tenant.gitHubConnectRequest.create({
      data: {
        ...request,
        stateHash: sha256Hex(state),
        expiresAt: new Date(now + STATE_TTL_MINUTES * MINUTE_MS),
      },
    });
    return state;
  }

  /**
   * state를 확인하고 써 버린다. 없음 · 재사용 · 만료 · 다른 세션 · 다른 단계면 400.
   * 지운 행이 있을 때만 통과시켜 동시에 두 번 와도 하나만 쓴다
   */
  async consume(
    state: string | undefined,
    sessionId: string,
    steps: readonly GitHubConnectStep[],
  ): Promise<ConnectRequest> {
    if (!state) {
      throw stateInvalid();
    }
    const stateHash = sha256Hex(state);
    const workspaceId = await this.db.githubConnectWorkspace(stateHash);
    if (!workspaceId) {
      throw stateInvalid();
    }
    const tenant = this.db.tenant(workspaceId);
    const where = {
      stateHash,
      sessionId,
      step: { in: [...steps] },
      expiresAt: { gt: new Date() },
    };
    const request = await tenant.gitHubConnectRequest.findFirst({
      where,
      select: {
        workspaceId: true,
        repositoryId: true,
        sessionId: true,
        step: true,
      },
    });
    const { count } = await tenant.gitHubConnectRequest.deleteMany({ where });
    if (!request || count === 0) {
      throw stateInvalid();
    }
    return request;
  }
}
