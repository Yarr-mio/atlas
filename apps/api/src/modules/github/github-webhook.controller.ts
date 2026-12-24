import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
} from '@nestjs/common';
import { GITHUB_WEBHOOK_PATH } from '@/common/http/body-limit.ts';
import { headerOf, type HttpRequest } from '@/common/http/http-types.ts';
import { GitHubWebhookService } from '@/modules/github/github-webhook.service.ts';

interface RawRequest extends HttpRequest {
  body?: unknown;
}

const EMPTY_BODY = Buffer.alloc(0);

/** GitHub가 부르는 자리. 세션이 없으므로 서명이 유일한 문이다 */
@Controller()
export class GitHubWebhookController {
  private readonly webhooks: GitHubWebhookService;

  constructor(@Inject(GitHubWebhookService) webhooks: GitHubWebhookService) {
    this.webhooks = webhooks;
  }

  @Post(GITHUB_WEBHOOK_PATH)
  @HttpCode(HttpStatus.NO_CONTENT)
  receive(@Req() request: RawRequest): Promise<void> {
    return this.webhooks.receive({
      body: Buffer.isBuffer(request.body) ? request.body : EMPTY_BODY,
      signature: headerOf(request, 'x-hub-signature-256'),
      event: headerOf(request, 'x-github-event'),
      deliveryId: headerOf(request, 'x-github-delivery'),
    });
  }
}
