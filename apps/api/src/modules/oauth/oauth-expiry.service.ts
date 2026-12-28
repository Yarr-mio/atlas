import { Inject, Injectable } from '@nestjs/common';
import { DAY_MS } from '@/common/time/durations.ts';
import { Database } from '@/infra/prisma/index.ts';
import { OAuthClientService } from '@/modules/oauth/oauth-client.service.ts';

/** 만료된 뒤에도 하루는 남겨, 막 만료된 앱 · 코드 · 토큰의 문의를 확인할 수 있게 한다 */
const EXPIRED_RETENTION_MS = DAY_MS;

export interface PurgedOAuthRows {
  clients: number;
  codes: number;
  grants: number;
}

/** 만료되어 다시 쓸 수 없는 OAuth 앱 등록 · 인가 코드 · 토큰을 지운다. PAT는 사용자가 직접 관리하므로 지우지 않는다 */
@Injectable()
export class OAuthExpiry {
  private readonly db: Database;
  private readonly clients: OAuthClientService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(OAuthClientService) clients: OAuthClientService,
  ) {
    this.db = db;
    this.clients = clients;
  }

  /** now 기준 하루 전에 만료된 행을 모든 팀에서 지우고 지운 수를 돌려준다 */
  async purgeExpired(now: Date): Promise<PurgedOAuthRows> {
    const before = new Date(now.getTime() - EXPIRED_RETENTION_MS);
    return {
      clients: await this.clients.deleteExpired(before),
      codes: await this.db.deleteExpiredOAuthCodes(before),
      grants: await this.db.deleteExpiredOAuthGrants(before),
    };
  }
}
