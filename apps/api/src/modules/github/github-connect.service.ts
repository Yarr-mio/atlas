import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  ErrorCode,
  GITHUB_CONNECT_RESULT_PARAM,
  GitHubConnectResult,
  type GitHubConnectStart,
  type RepositoryParam,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { GitHubConnectStep } from '@/infra/prisma/index.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  GITHUB_APP_CLIENT,
  type GitHubAppClient,
} from '@/modules/github/github-app.client.ts';
import {
  type ConnectTarget,
  GitHubConnectScope,
  type RepositoryRef,
} from '@/modules/github/github-connect-scope.ts';
import { GitHubConnectState } from '@/modules/github/github-connect-state.ts';
import { GitHubRequestError } from '@/modules/github/github-http.ts';
import { RepositoryConnector } from '@/modules/github/repository-connector.service.ts';

const APP_DISABLED_DETAIL = '이 서버에는 GitHub App이 설정되어 있지 않습니다.';
/** GitHub가 Setup URL에 싣는 값: 조직 관리자의 승인을 기다린다 */
const SETUP_ACTION_REQUEST = 'request';
/** 웹 첫 화면. state를 확인하지 못하면 어느 프로젝트인지 몰라 여기로 보낸다 */
const HOME_PATH = '/';

export interface SetupQuery {
  state?: string;
  setup_action?: string;
}

export interface CallbackQuery {
  state?: string;
  code?: string;
}

/** GitHub에 다녀온 요청 */
interface ReturnedRequest {
  session: ActiveSession;
  step: GitHubConnectStep;
  target: ConnectTarget;
}

/**
 * 등록한 레포를 GitHub App에 잇는다(F09). 순서는 인가 → (설치돼 있지 않으면) 설치 → 다시 인가다.
 * GitHub가 돌려주는 installation_id는 누구나 꾸며 넣을 수 있어 읽지 않는다. 설치 번호는 서버가 App 키로 GitHub에
 * 묻고, 그 설치의 레포에 접근할 수 있는지는 인가받은 사람의 권한으로 묻는다
 */
@Injectable()
export class GitHubConnectService {
  private readonly logger = new Logger(GitHubConnectService.name);
  private readonly states: GitHubConnectState;
  private readonly scope: GitHubConnectScope;
  private readonly connector: RepositoryConnector;
  private readonly app: GitHubAppClient | null;

  constructor(
    @Inject(GitHubConnectState) states: GitHubConnectState,
    @Inject(GitHubConnectScope) scope: GitHubConnectScope,
    @Inject(RepositoryConnector) connector: RepositoryConnector,
    @Inject(GITHUB_APP_CLIENT) app: GitHubAppClient | null,
  ) {
    this.states = states;
    this.scope = scope;
    this.connector = connector;
    this.app = app;
  }

  /** F09 `App 설치`: 브라우저가 이동할 GitHub 인가 주소를 준다 */
  async start(
    session: ActiveSession,
    params: RepositoryParam,
  ): Promise<GitHubConnectStart> {
    const client = this.client();
    const ref = await this.scope.fromParams(session.userId, params);
    const state = await this.issue(session, ref, GitHubConnectStep.authorize);
    return { url: client.authorizeUrl(state) };
  }

  /** 설치를 마치고 돌아옴(Setup URL). 여기서는 아무것도 잇지 않고 다시 인가받으러 보낸다 */
  async afterInstall(
    session: ActiveSession,
    query: SetupQuery,
  ): Promise<string> {
    const client = this.client();
    const returned = await this.returned(session, query.state, [
      GitHubConnectStep.install,
    ]);
    if (!returned) {
      return resultPath(HOME_PATH, GitHubConnectResult.enum.expired);
    }
    const { target } = returned;
    if (query.setup_action === SETUP_ACTION_REQUEST) {
      return resultPath(
        target.settingsPath,
        GitHubConnectResult.enum.requested,
      );
    }
    return client.authorizeUrl(
      await this.issue(session, target, GitHubConnectStep.verify),
    );
  }

  /** 인가하고 돌아옴(Callback URL). 돌아갈 주소를 준다 */
  async afterAuthorize(
    session: ActiveSession,
    query: CallbackQuery,
  ): Promise<string> {
    const client = this.client();
    const returned = await this.returned(session, query.state, [
      GitHubConnectStep.authorize,
      GitHubConnectStep.verify,
    ]);
    if (!returned) {
      return resultPath(HOME_PATH, GitHubConnectResult.enum.expired);
    }
    const { target } = returned;
    if (!query.code) {
      return resultPath(
        target.settingsPath,
        GitHubConnectResult.enum.cancelled,
      );
    }
    try {
      return await this.withUserToken(client, query.code, (token) =>
        this.connect(client, returned, token),
      );
    } catch (error) {
      if (!(error instanceof GitHubRequestError)) {
        throw error;
      }
      this.logger.warn(`GitHub 연결 실패: ${error.message}`);
      return resultPath(target.settingsPath, GitHubConnectResult.enum.failed);
    }
  }

  private async connect(
    client: GitHubAppClient,
    { session, step, target }: ReturnedRequest,
    userToken: string,
  ): Promise<string> {
    const installationId = await client.repositoryInstallation(target.fullName);
    if (installationId === null) {
      return step === GitHubConnectStep.verify
        ? resultPath(
            target.settingsPath,
            GitHubConnectResult.enum.not_installed,
          )
        : client.installUrl(
            await this.issue(session, target, GitHubConnectStep.install),
          );
    }
    const repositories = await client.userRepositories(
      userToken,
      installationId,
    );
    if (!repositories.some(({ fullName }) => fullName === target.fullName)) {
      return resultPath(
        target.settingsPath,
        GitHubConnectResult.enum.no_access,
      );
    }
    await this.connector.connect({
      workspaceId: target.workspaceId,
      actorUserId: session.userId,
      installationId,
      repositories,
    });
    return resultPath(target.settingsPath, GitHubConnectResult.enum.connected);
  }

  /** 그 사람의 토큰은 접근 확인에만 쓰고 바로 버린다 */
  private async withUserToken<T>(
    client: GitHubAppClient,
    code: string,
    use: (token: string) => Promise<T>,
  ): Promise<T> {
    const token = await client.exchangeCode(code);
    try {
      return await use(token);
    } finally {
      await client.revokeUserToken(token).catch(() => {
        this.logger.warn('GitHub 사용자 토큰을 폐기하지 못했습니다');
      });
    }
  }

  /** state를 확인하고 써 버린다. 확인되지 않으면 null */
  private async returned(
    session: ActiveSession,
    state: string | undefined,
    steps: readonly GitHubConnectStep[],
  ): Promise<ReturnedRequest | null> {
    const request = await this.states.consume(state, session.sessionId, steps);
    if (!request) {
      return null;
    }
    const { step, ...ref } = request;
    const target = await this.scope.recheck(session.userId, ref);
    return { session, step, target };
  }

  private issue(
    { sessionId }: ActiveSession,
    { workspaceId, repositoryId }: RepositoryRef,
    step: GitHubConnectStep,
  ): Promise<string> {
    return this.states.issue({ workspaceId, repositoryId, sessionId, step });
  }

  private client(): GitHubAppClient {
    if (!this.app) {
      throw new AppError(
        ErrorCode.GitHubAppDisabled,
        HttpStatus.NOT_FOUND,
        APP_DISABLED_DETAIL,
      );
    }
    return this.app;
  }
}

function resultPath(path: string, result: GitHubConnectResult): string {
  return `${path}?${GITHUB_CONNECT_RESULT_PARAM}=${result}`;
}
