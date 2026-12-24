import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  type OAuthConsentContext,
  OAuthConsentDecisionInput,
  type OAuthConsentDecisionResponse,
  OAuthSwitchAccountInput,
  type OAuthSwitchAccountResponse,
} from '@polaris/schema';
import { z } from 'zod';
import type { CookieResponse, HttpRequest } from '@/common/http/http-types.ts';
import { createZodDto } from '@/common/validation/zod-dto.ts';
import { InMemoryTokenBucket } from '@/mcp/core/rate-limiter.ts';
import {
  OAuthClientService,
  type DcrClientResponse,
} from '@/modules/oauth/oauth-client.service.ts';
import {
  type NoStoreResponse,
  OAuthErrorFilter,
  OAuthProtocolError,
  setNoStoreHeaders,
} from '@/modules/oauth/oauth-error.ts';
import type { OAuthTokenResponse } from '@/modules/oauth/oauth-token-helpers.ts';
import { OAuthTokenService } from '@/modules/oauth/oauth-token.service.ts';
import { OAuthService } from '@/modules/oauth/oauth.service.ts';
import {
  AuthCookie,
  clearAuthCookie,
  cookieOptions,
  isSafeOAuthReturn,
  readAuthCookie,
  SHORT_COOKIE_MS,
} from '@/modules/auth/auth-cookies.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import {
  type ActiveSession,
  SessionService,
} from '@/modules/auth/session.service.ts';

class ConsentDecisionDto extends createZodDto(OAuthConsentDecisionInput) {}
class SwitchAccountDto extends createZodDto(OAuthSwitchAccountInput) {}
class OAuthRecordDto extends createZodDto(z.record(z.string(), z.unknown())) {}

interface RedirectResponse extends CookieResponse, NoStoreResponse {
  redirect(status: number, url: string): void;
}

const DCR_RATE_RULE = { capacity: 10, refillPerMinute: 10 } as const;
const AUTHORIZE_RATE_RULE = { capacity: 30, refillPerMinute: 30 } as const;

function clientIpOf(request: HttpRequest): string {
  const ip = (request as HttpRequest & { ip?: string }).ip;
  return ip && ip.length > 0 ? ip : 'unknown';
}

function buildConsentQuery(query: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string' && value.length > 0) {
      params.set(key, value);
    }
  }
  return params.toString();
}

/** OAuth 2.1 인가 서버 엔드포인트 (DCR · 인가 · 동의 · 토큰 · 폐기) */
@Controller('oauth')
@UseFilters(OAuthErrorFilter)
export class OAuthController {
  private readonly clients: OAuthClientService;
  private readonly oauth: OAuthService;
  private readonly tokens: OAuthTokenService;
  private readonly sessions: SessionService;
  private readonly ipLimiter = new InMemoryTokenBucket();

  constructor(
    @Inject(OAuthClientService) clients: OAuthClientService,
    @Inject(OAuthService) oauth: OAuthService,
    @Inject(OAuthTokenService) tokens: OAuthTokenService,
    @Inject(SessionService) sessions: SessionService,
  ) {
    this.clients = clients;
    this.oauth = oauth;
    this.tokens = tokens;
    this.sessions = sessions;
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() body: OAuthRecordDto,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) res: NoStoreResponse,
  ): Promise<DcrClientResponse> {
    setNoStoreHeaders(res);
    const limit = await this.ipLimiter.consume(
      `dcr:${clientIpOf(request)}`,
      DCR_RATE_RULE,
    );
    if (!limit.allowed) {
      throw new OAuthProtocolError(
        'temporarily_unavailable',
        '요청이 너무 많습니다. 잠시 후 다시 시도하세요.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return this.clients.registerDcr(body);
  }

  @Get('authorize')
  async authorize(
    @Query() query: OAuthRecordDto,
    @Req() request: HttpRequest,
    @Res() res: RedirectResponse,
  ): Promise<void> {
    setNoStoreHeaders(res);
    const limit = await this.ipLimiter.consume(
      `auth:${clientIpOf(request)}`,
      AUTHORIZE_RATE_RULE,
    );
    if (!limit.allowed) {
      throw new OAuthProtocolError(
        'temporarily_unavailable',
        '요청이 너무 많습니다. 잠시 후 다시 시도하세요.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    await this.oauth.validateAuthorizeParams(query);
    const consentPath = `/oauth/consent?${buildConsentQuery(query)}`;
    const sessionToken = readAuthCookie(request, AuthCookie.Session);
    if (sessionToken) {
      try {
        await this.sessions.require(sessionToken);
        res.redirect(HttpStatus.FOUND, `${this.oauth.appOrigin}${consentPath}`);
        return;
      } catch {
        // 만료/무효 세션이면 로그인으로 이동한다
      }
    }
    res.cookie(
      AuthCookie.OAuthReturn,
      consentPath,
      cookieOptions(this.oauth.secureCookies, SHORT_COOKIE_MS),
    );
    res.redirect(HttpStatus.FOUND, `${this.oauth.appOrigin}/login`);
  }

  @Get('consent-context')
  @UseGuards(SessionGuard)
  consentContext(
    @CurrentSession() session: ActiveSession,
    @Query() query: OAuthRecordDto,
  ): Promise<OAuthConsentContext> {
    return this.oauth.getConsentContext(session.userId, query);
  }

  @Post('authorize/decision')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async decision(
    @CurrentSession() session: ActiveSession,
    @Body() body: ConsentDecisionDto,
  ): Promise<OAuthConsentDecisionResponse> {
    return { redirectTo: await this.oauth.decideConsent(session.userId, body) };
  }

  @Post('switch-account')
  @HttpCode(HttpStatus.OK)
  async switchAccount(
    @Body() body: SwitchAccountDto,
    @Req() request: HttpRequest,
    @Res({ passthrough: true }) res: CookieResponse,
  ): Promise<OAuthSwitchAccountResponse> {
    const token = readAuthCookie(request, AuthCookie.Session);
    if (token) {
      await this.sessions.revokeToken(token);
    }
    clearAuthCookie(res, AuthCookie.Session, this.oauth.secureCookies);
    if (isSafeOAuthReturn(body.returnTo)) {
      res.cookie(
        AuthCookie.OAuthReturn,
        body.returnTo,
        cookieOptions(this.oauth.secureCookies, SHORT_COOKIE_MS),
      );
    }
    return { redirectTo: '/login' };
  }

  @Post('token')
  @HttpCode(HttpStatus.OK)
  token(
    @Body() body: OAuthRecordDto,
    @Res({ passthrough: true }) res: NoStoreResponse,
  ): Promise<OAuthTokenResponse> {
    setNoStoreHeaders(res);
    return this.tokens.exchangeToken(body);
  }

  @Post('revoke')
  @HttpCode(HttpStatus.OK)
  async revoke(
    @Body() body: OAuthRecordDto,
    @Res({ passthrough: true }) res: NoStoreResponse,
  ): Promise<Record<string, never>> {
    setNoStoreHeaders(res);
    await this.tokens.revokeToken(body);
    return {};
  }
}
