import { Module } from '@nestjs/common';
import { ENV } from '@/common/env/env.module.ts';
import { AuthController } from '@/modules/auth/auth.controller.ts';
import { AuthFlowService } from '@/modules/auth/auth-flow.service.ts';
import { EmailLoginController } from '@/modules/auth/email-login.controller.ts';
import { EmailLoginService } from '@/modules/auth/email-login.service.ts';
import { LoginService } from '@/modules/auth/login.service.ts';
import { OAUTH_CLIENTS } from '@/modules/auth/oauth/oauth-client.ts';
import { createOAuthClients } from '@/modules/auth/oauth/oauth-clients.ts';
import { SessionGuard } from '@/modules/auth/session.guard.ts';
import { SessionService } from '@/modules/auth/session.service.ts';

@Module({
  controllers: [AuthController, EmailLoginController],
  providers: [
    { provide: OAUTH_CLIENTS, useFactory: createOAuthClients, inject: [ENV] },
    SessionService,
    SessionGuard,
    LoginService,
    AuthFlowService,
    EmailLoginService,
  ],
  exports: [SessionService, SessionGuard],
})
export class AuthModule {}
