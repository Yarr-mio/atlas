import { Controller, Get, Inject } from '@nestjs/common';
import {
  AgentScope,
  MCP_PATH,
  OAUTH_AUTHORIZE_PATH,
  OAUTH_REGISTER_PATH,
  OAUTH_REVOKE_PATH,
  OAUTH_TOKEN_PATH,
} from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';

/** RFC 9728 Protected Resource Metadata · RFC 8414 Authorization Server Metadata */
@Controller('.well-known')
export class OAuthMetadataController {
  private readonly appOrigin: string;

  constructor(@Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>) {
    this.appOrigin = env.APP_ORIGIN.replace(/\/$/, '');
  }

  @Get('oauth-protected-resource')
  protectedResource() {
    return {
      resource: `${this.appOrigin}${MCP_PATH}`,
      authorization_servers: [this.appOrigin],
      scopes_supported: AgentScope.options,
      bearer_methods_supported: ['header'],
    };
  }

  /** RFC 9728 §3.1 경로 삽입 형태 별칭 */
  @Get('oauth-protected-resource/mcp')
  protectedResourceMcp() {
    return this.protectedResource();
  }

  @Get('oauth-authorization-server')
  authorizationServer() {
    return {
      issuer: this.appOrigin,
      authorization_endpoint: `${this.appOrigin}${OAUTH_AUTHORIZE_PATH}`,
      token_endpoint: `${this.appOrigin}${OAUTH_TOKEN_PATH}`,
      registration_endpoint: `${this.appOrigin}${OAUTH_REGISTER_PATH}`,
      revocation_endpoint: `${this.appOrigin}${OAUTH_REVOKE_PATH}`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: AgentScope.options,
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
    };
  }
}
