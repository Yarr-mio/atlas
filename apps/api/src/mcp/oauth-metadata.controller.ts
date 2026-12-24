import { Controller, Get, Inject } from '@nestjs/common';
import { AgentScope, MCP_PATH } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';

/** RFC 9728 OAuth 2.0 Protected Resource Metadata */
@Controller('.well-known/oauth-protected-resource')
export class OAuthMetadataController {
  private readonly appOrigin: string;

  constructor(@Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>) {
    this.appOrigin = env.APP_ORIGIN.replace(/\/$/, '');
  }

  @Get()
  protectedResource() {
    return {
      resource: `${this.appOrigin}${MCP_PATH}`,
      authorization_servers: [this.appOrigin],
      scopes_supported: AgentScope.options,
      bearer_methods_supported: ['header'],
    };
  }
}
