import { Module } from '@nestjs/common';
import { AccountModule } from '@/modules/account/account.module.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { OAuthCleanup } from '@/modules/oauth/oauth-cleanup.service.ts';
import { OAuthClientService } from '@/modules/oauth/oauth-client.service.ts';
import { OAuthErrorFilter } from '@/modules/oauth/oauth-error.ts';
import { OAuthExpiry } from '@/modules/oauth/oauth-expiry.service.ts';
import { OAuthTokenService } from '@/modules/oauth/oauth-token.service.ts';
import { OAuthController } from '@/modules/oauth/oauth.controller.ts';
import { OAuthService } from '@/modules/oauth/oauth.service.ts';

@Module({
  imports: [AuthModule, AccountModule],
  controllers: [OAuthController],
  providers: [
    OAuthErrorFilter,
    OAuthCleanup,
    OAuthClientService,
    OAuthExpiry,
    OAuthService,
    OAuthTokenService,
  ],
  exports: [OAuthClientService, OAuthService, OAuthTokenService],
})
export class OAuthModule {}
