import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { vi } from 'vitest';
import {
  GITHUB_ENDPOINTS,
  type GitHubEndpoints,
} from '@/modules/github/github-app.client.ts';
import { isSignedBy } from './fake-github-jwt.ts';
import { json, pageOf, readJson } from './fake-github-http.ts';

const OK = 200;
const NO_CONTENT = 204;
const UNAUTHORIZED = 401;
const NOT_FOUND = 404;
const CREATED = 201;
const SERVER_ERROR = 500;

export const APP_SLUG = 'atlas-test';
export const WEBHOOK_SECRET = 'webhook-secret';
const APP_ID = '7';
const CLIENT_ID = 'Iv1.test';
const CLIENT_SECRET = 'client-secret';

export interface FakeRepository {
  id: number;
  /** `owner/name` */
  fullName: string;
}

interface FakeInstallation {
  id: number;
  repositories: FakeRepository[];
  /** 이 설치의 레포에 접근할 수 있는 GitHub 계정과 그 계정이 볼 수 있는 레포 */
  access: Map<string, FakeRepository[]>;
}

export interface FakePullRequest {
  number: number;
  title: string;
  state: 'open' | 'closed';
  draft: boolean;
  merged_at: string | null;
  updated_at: string;
  head: { ref: string; repo: { id: number } | null };
  base: { repo: { id: number } };
}

interface Incoming {
  response: ServerResponse;
  url: URL;
  body: Record<string, unknown>;
  token: string | undefined;
  /** 주소에서 읽은 값 */
  found: string[];
}

/** 실제 GitHub처럼 App 서명 · 토큰을 확인하는 가짜 서버. 앱을 시작하기 전에 start()한다 */
export class FakeGitHub {
  readonly revokedTokens: string[] = [];
  /** true면 모든 요청에 500 */
  down = false;
  /** true면 열린 PR 목록만 500 */
  pullRequestListDown = false;
  /** PR 하나를 묻는 요청은 이것이 끝난 뒤에 답한다 */
  pullRequestGate: Promise<void> = Promise.resolve();
  private readonly keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  private readonly installations = new Map<number, FakeInstallation>();
  private readonly codes = new Map<string, string>();
  private readonly userTokens = new Map<string, string>();
  private readonly installationTokens = new Map<string, number>();
  private readonly pullRequests = new Map<string, FakePullRequest>();
  private readonly server: Server;

  constructor() {
    this.server = createServer((request, response) => {
      void this.handle(request, response);
    });
  }

  async start(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.server.listen(0, '127.0.0.1', resolve);
    });
    const pem = this.keys.privateKey.export({ type: 'pkcs1', format: 'pem' });
    vi.stubEnv('GITHUB_APP_ID', APP_ID);
    vi.stubEnv('GITHUB_APP_SLUG', APP_SLUG);
    vi.stubEnv(
      'GITHUB_APP_PRIVATE_KEY',
      Buffer.from(pem.toString()).toString('base64'),
    );
    vi.stubEnv('GITHUB_APP_WEBHOOK_SECRET', WEBHOOK_SECRET);
    vi.stubEnv('GITHUB_APP_CLIENT_ID', CLIENT_ID);
    vi.stubEnv('GITHUB_APP_CLIENT_SECRET', CLIENT_SECRET);
  }

  async stop(): Promise<void> {
    vi.unstubAllEnvs();
    await new Promise((resolve) => this.server.close(resolve));
  }

  /** startAuthApp의 overrides에 넣는다 */
  get override(): { provide: symbol; useValue: GitHubEndpoints } {
    const { port } = this.server.address() as AddressInfo;
    const origin = `http://127.0.0.1:${port}`;
    return {
      provide: GITHUB_ENDPOINTS,
      useValue: { web: origin, api: origin },
    };
  }

  install(id: number, repositories: FakeRepository[]): void {
    this.installations.set(id, { id, repositories, access: new Map() });
  }

  /** 이 계정이 그 설치에서 볼 수 있는 레포(비우면 설치의 모든 레포) */
  grant(login: string, installationId: number, visible?: FakeRepository[]) {
    const installation = this.installations.get(installationId)!;
    installation.access.set(login, visible ?? installation.repositories);
  }

  /** 설치에서 레포를 뺀다 */
  keepOnly(installationId: number, repositories: FakeRepository[]): void {
    this.installations.get(installationId)!.repositories = repositories;
  }

  /** 이 계정으로 인가받은 한 번짜리 코드 */
  codeFor(login: string): string {
    const code = randomUUID();
    this.codes.set(code, login);
    return code;
  }

  putPullRequest(fullName: string, pullRequest: FakePullRequest): void {
    this.pullRequests.set(`${fullName}#${pullRequest.number}`, pullRequest);
  }

  /** 주소 모양 → 답. `:이름` 자리 값이 순서대로 들어온다 */
  private readonly routes: [
    pattern: RegExp,
    reply: (call: Incoming) => void,
  ][] = [
    [
      /^POST \/login\/oauth\/access_token$/,
      ({ response, body }) => this.exchange(response, body),
    ],
    [
      /^DELETE \/applications\/[^/]+\/token$/,
      ({ response, body }) => {
        this.revokedTokens.push(String(body['access_token']));
        response.writeHead(NO_CONTENT).end();
      },
    ],
    [
      /^POST \/app\/installations\/(\d+)\/access_tokens$/,
      ({ response, token, found: [id] }) =>
        this.installationToken(response, Number(id), token),
    ],
    [
      /^GET \/repos\/([^/]+\/[^/]+)\/installation$/,
      ({ response, token, found: [name = ''] }) =>
        this.repositoryInstallation(response, name, token),
    ],
    [
      /^GET \/repos\/([^/]+\/[^/]+)\/pulls\/(\d+)$/,
      ({ response, token, found: [name, number] }) => {
        void this.pullRequestGate.then(() =>
          this.pullRequest(response, `${name}#${number}`, token),
        );
      },
    ],
    [
      /^GET \/repos\/([^/]+\/[^/]+)\/pulls$/,
      ({ response, url, token, found: [name = ''] }) =>
        this.openPullRequests(response, url, name, token),
    ],
    [
      /^GET \/user\/installations\/(\d+)\/repositories$/,
      ({ response, url, token = '', found: [id] }) =>
        this.page(
          response,
          url,
          this.installations
            .get(Number(id))
            ?.access.get(this.userTokens.get(token) ?? ''),
        ),
    ],
    [
      /^GET \/installation\/repositories$/,
      ({ response, url, token = '' }) =>
        this.page(
          response,
          url,
          this.installations.get(this.installationTokens.get(token) ?? 0)
            ?.repositories,
        ),
    ],
  ];

  private async handle(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://github.test');
    const body = await readJson(request);
    if (this.down || !request.headers['user-agent']) {
      json(response, SERVER_ERROR, {});
      return;
    }
    const token = /^Bearer (.+)$/.exec(
      request.headers.authorization ?? '',
    )?.[1];
    for (const [pattern, reply] of this.routes) {
      const match = pattern.exec(`${request.method} ${url.pathname}`);
      if (match) {
        reply({ response, url, body, token, found: match.slice(1) });
        return;
      }
    }
    json(response, NOT_FOUND, {});
  }

  private exchange(
    response: ServerResponse,
    body: Record<string, unknown>,
  ): void {
    const code = String(body['code']);
    const login = this.codes.get(code);
    this.codes.delete(code);
    if (!login || body['client_secret'] !== CLIENT_SECRET) {
      json(response, OK, { error: 'bad_verification_code' });
      return;
    }
    const token = `ghu_${randomUUID()}`;
    this.userTokens.set(token, login);
    json(response, OK, { access_token: token });
  }

  private isApp(token: string | undefined): boolean {
    return isSignedBy(this.keys.publicKey, APP_ID, token);
  }

  private installationToken(
    response: ServerResponse,
    id: number,
    token: string | undefined,
  ): void {
    if (!this.isApp(token) || !this.installations.has(id)) {
      json(response, UNAUTHORIZED, {});
      return;
    }
    const issued = `ghs_${randomUUID()}`;
    this.installationTokens.set(issued, id);
    json(response, CREATED, { token: issued });
  }

  private repositoryInstallation(
    response: ServerResponse,
    fullName: string,
    token: string | undefined,
  ): void {
    const found = [...this.installations.values()].find(({ repositories }) =>
      repositories.some((repository) => repository.fullName === fullName),
    );
    if (!this.isApp(token) || !found) {
      json(response, NOT_FOUND, {});
      return;
    }
    json(response, OK, { id: found.id });
  }

  private page(
    response: ServerResponse,
    url: URL,
    repositories: FakeRepository[] | undefined,
  ): void {
    if (!repositories) {
      json(response, NOT_FOUND, {});
      return;
    }
    json(response, OK, {
      total_count: repositories.length,
      repositories: pageOf(repositories, url).map(({ id, fullName }) => ({
        id,
        full_name: fullName,
      })),
    });
  }

  private openPullRequests(
    response: ServerResponse,
    url: URL,
    fullName: string,
    token: string | undefined,
  ): void {
    if (this.pullRequestListDown) {
      json(response, SERVER_ERROR, {});
      return;
    }
    if (!this.installationTokens.has(token ?? '')) {
      json(response, NOT_FOUND, {});
      return;
    }
    const open = [...this.pullRequests]
      .filter(([key]) => key.startsWith(`${fullName}#`))
      .map(([, pullRequest]) => pullRequest)
      .filter(({ state }) => state === url.searchParams.get('state'));
    json(response, OK, pageOf(open, url));
  }

  private pullRequest(
    response: ServerResponse,
    key: string,
    token: string | undefined,
  ): void {
    const found = this.pullRequests.get(key);
    if (!found || !this.installationTokens.has(token ?? '')) {
      json(response, NOT_FOUND, {});
      return;
    }
    json(response, OK, found);
  }
}
