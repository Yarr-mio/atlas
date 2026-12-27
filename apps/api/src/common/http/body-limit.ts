import type { NestExpressApplication } from '@nestjs/platform-express';

/** `/mcp` 한글 문서 쓰기(4만 자 ≈ 120 KB+)와 `edit_qa_tc` 배치를 수용하기 위한 본문 상한 */
export const HTTP_BODY_LIMIT = '2mb';

/** GitHub가 부르는 웹훅 주소. 서명을 원문 바이트로 확인해야 해서 이 주소만 본문을 해석하지 않고 받는다 */
export const GITHUB_WEBHOOK_PATH = '/github/webhook';
/** PR 본문 · 레포 목록이 든 웹훅 상한. 로그인 없이 받는 주소라 GitHub 상한(25 MB)보다 훨씬 낮게 둔다 */
export const GITHUB_WEBHOOK_BODY_LIMIT = '5mb';

const QUERY_START = '?';

function isGitHubWebhook({ url = '' }: { url?: string }): boolean {
  return url.split(QUERY_START)[0] === GITHUB_WEBHOOK_PATH;
}

/** raw가 먼저 읽은 요청은 뒤의 json · urlencoded가 다시 읽지 않는다 */
export function configureHttpBodyLimits(app: NestExpressApplication): void {
  app.useBodyParser('raw', {
    type: isGitHubWebhook,
    limit: GITHUB_WEBHOOK_BODY_LIMIT,
    inflate: false,
  });
  app.useBodyParser('json', { limit: HTTP_BODY_LIMIT });
  app.useBodyParser('urlencoded', { extended: true, limit: HTTP_BODY_LIMIT });
}
