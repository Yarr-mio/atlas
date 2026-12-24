import { Inject, Injectable, Logger } from '@nestjs/common';
import { Database } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { pullRequestLinkChanges } from '@/modules/github/pull-request-links.ts';
import { PullRequestReader } from '@/modules/github/pull-request-reader.service.ts';
import {
  type ConnectInput,
  type ConnectionChange,
  connectionEvents,
  connectRepositories,
} from '@/modules/github/repository-connection.ts';

/** 확인을 마친 레포를 팀에 잇고 화면에 알린다 */
@Injectable()
export class RepositoryConnector {
  private readonly logger = new Logger(RepositoryConnector.name);
  private readonly db: Database;
  private readonly events: RealtimeBus;
  private readonly pullRequests: PullRequestReader;

  constructor(
    @Inject(Database) db: Database,
    @Inject(RealtimeBus) events: RealtimeBus,
    @Inject(PullRequestReader) pullRequests: PullRequestReader,
  ) {
    this.db = db;
    this.events = events;
    this.pullRequests = pullRequests;
  }

  async connect(input: ConnectInput): Promise<void> {
    const { workspaceId } = input;
    const changes = await this.db
      .tenant(workspaceId)
      .$transaction((tx) => connectRepositories(tx, input));
    this.events.publish(workspaceId, ...connectionEvents(workspaceId, changes));
    void this.fillLinkedPullRequests(workspaceId, changes);
  }

  /** 이미 문서 · 이슈에 붙어 있던 PR을 뒤에서 읽어 채운다(돌아오는 화면을 기다리게 하지 않는다) */
  private async fillLinkedPullRequests(
    workspaceId: string,
    changes: readonly ConnectionChange[],
  ): Promise<void> {
    try {
      for (const { projectId, links } of changes) {
        await this.pullRequests.fill({
          workspaceId,
          projectId,
          urls: links.urls,
        });
        this.events.publish(
          workspaceId,
          ...pullRequestLinkChanges(projectId, links),
        );
      }
    } catch {
      this.logger.warn('이미 붙은 PR의 상태를 채우지 못했습니다');
    }
  }
}
