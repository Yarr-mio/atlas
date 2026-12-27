import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { z } from 'zod';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  GITHUB_APP_CONFIG,
  type GitHubAppConfig,
} from '@/modules/github/github-app.config.ts';
import {
  GITHUB_APP_CLIENT,
  type GitHubAppClient,
} from '@/modules/github/github-app.client.ts';
import {
  connectionEvents,
  type DisconnectFilter,
  disconnectRepositories,
} from '@/modules/github/repository-connection.ts';
import {
  WebhookApplier,
  type WebhookPlan,
} from '@/modules/github/webhook-applier.service.ts';
import {
  applyBranchCreated,
  applyPullRequest,
} from '@/modules/github/webhook-effects.ts';
import {
  BRANCH_REF_TYPE,
  CreateEvent,
  endsInstallation,
  InstallationEvent,
  InstallationRepositoriesEvent,
  PullRequestEvent,
  REPOSITORIES_REMOVED_ACTION,
  WebhookEventName,
} from '@/modules/github/webhook-event.ts';
import { isSignedWebhook } from '@/modules/github/webhook-signature.ts';

const NOT_FOUND_DETAIL = '없는 주소입니다.';
const SIGNATURE_DETAIL = '웹훅 서명이 올바르지 않습니다.';
const PAYLOAD_DETAIL = '웹훅 내용을 읽을 수 없습니다.';

/** 받은 그대로의 배달 */
export interface WebhookDelivery {
  body: Uint8Array;
  signature: string | null;
  event: string | null;
  deliveryId: string | null;
}

function payloadInvalid(): AppError {
  return new AppError(
    ErrorCode.GitHubPayloadInvalid,
    HttpStatus.BAD_REQUEST,
    PAYLOAD_DETAIL,
  );
}

function parseJson(body: Uint8Array): unknown {
  try {
    return JSON.parse(Buffer.from(body).toString('utf8'));
  } catch {
    throw payloadInvalid();
  }
}

function parseEvent<T extends z.ZodType>(schema: T, payload: unknown) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw payloadInvalid();
  }
  return parsed.data;
}

/**
 * GitHub 웹훅: 서명을 확인하고, 배달이 할 일을 정해 반영하게 한다. 본문과 비밀값은 로그에 남기지 않는다.
 * 반영에 실패하면 5xx로 답해 GitHub의 배달 기록에서 다시 보낼 수 있게 한다
 */
@Injectable()
export class GitHubWebhookService {
  private readonly applier: WebhookApplier;
  private readonly config: GitHubAppConfig | null;
  private readonly app: GitHubAppClient | null;

  constructor(
    @Inject(WebhookApplier) applier: WebhookApplier,
    @Inject(GITHUB_APP_CONFIG) config: GitHubAppConfig | null,
    @Inject(GITHUB_APP_CLIENT) app: GitHubAppClient | null,
  ) {
    this.applier = applier;
    this.config = config;
    this.app = app;
  }

  async receive(delivery: WebhookDelivery): Promise<void> {
    const { config, app } = this;
    if (!config || !app) {
      throw notFoundError(NOT_FOUND_DETAIL);
    }
    if (
      !isSignedWebhook(config.webhookSecret, delivery.body, delivery.signature)
    ) {
      throw new AppError(
        ErrorCode.GitHubSignatureInvalid,
        HttpStatus.UNAUTHORIZED,
        SIGNATURE_DETAIL,
      );
    }
    const deliveryId = parseEvent(z.uuid(), delivery.deliveryId);
    const plan = await this.plan(app, delivery.event, parseJson(delivery.body));
    if (plan) {
      await this.applier.apply(plan, deliveryId);
    }
  }

  /** 배달이 할 일. 다루지 않는 이벤트면 null */
  private async plan(
    app: GitHubAppClient,
    name: string | null,
    payload: unknown,
  ): Promise<WebhookPlan | null> {
    switch (name) {
      case WebhookEventName.PullRequest: {
        const event = parseEvent(PullRequestEvent, payload);
        return {
          installationId: event.installation.id,
          effect: (tx, workspaceId) => applyPullRequest(tx, workspaceId, event),
          needsOpenPullRequests: event.pull_request.merged_at !== null,
        };
      }
      case WebhookEventName.Create: {
        const event = parseEvent(CreateEvent, payload);
        return event.ref_type === BRANCH_REF_TYPE
          ? {
              installationId: event.installation.id,
              effect: (tx, workspaceId) =>
                applyBranchCreated(tx, workspaceId, event),
            }
          : null;
      }
      case WebhookEventName.Installation: {
        const { action, installation } = parseEvent(InstallationEvent, payload);
        return endsInstallation(action)
          ? this.disconnection(installation.id)
          : null;
      }
      case WebhookEventName.InstallationRepositories:
        return this.removal(
          app,
          parseEvent(InstallationRepositoriesEvent, payload),
        );
      default:
        return null;
    }
  }

  private disconnection(
    installationId: bigint,
    filter?: DisconnectFilter,
  ): WebhookPlan {
    return {
      installationId,
      effect: async (tx, workspaceId) =>
        connectionEvents(
          workspaceId,
          await disconnectRepositories(tx, workspaceId, installationId, filter),
        ),
    };
  }

  /**
   * 설치에서 레포를 뺌. "모든 레포"에서 "고른 레포"로 바꾸면 GitHub가 뺀 목록을 빈 배열로 보내므로,
   * 그때는 지금 남은 레포를 물어 거기 없는 것을 되돌린다
   */
  private async removal(
    app: GitHubAppClient,
    event: InstallationRepositoriesEvent,
  ): Promise<WebhookPlan | null> {
    if (event.action !== REPOSITORIES_REMOVED_ACTION) {
      return null;
    }
    const installationId = event.installation.id;
    const removed = event.repositories_removed.map(({ id }) => id);
    if (removed.length > 0) {
      return this.disconnection(installationId, {
        githubRepositoryId: { in: removed },
      });
    }
    const kept = await app.installationRepositories(installationId);
    return this.disconnection(installationId, {
      githubRepositoryId: { notIn: kept.map(({ id }) => id) },
    });
  }
}
