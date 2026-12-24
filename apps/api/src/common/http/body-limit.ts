import type { NestExpressApplication } from '@nestjs/platform-express';

/** `/mcp` 한글 문서 쓰기(4만 자 ≈ 120 KB+)와 `edit_qa_tc` 배치를 수용하기 위한 본문 상한 */
export const HTTP_BODY_LIMIT = '2mb';

export function configureHttpBodyLimits(app: NestExpressApplication): void {
  app.useBodyParser('json', { limit: HTTP_BODY_LIMIT });
  app.useBodyParser('urlencoded', { extended: true, limit: HTTP_BODY_LIMIT });
}
