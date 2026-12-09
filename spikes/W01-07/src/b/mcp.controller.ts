import { All, Controller, Module, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { toNodeHandler } from '@modelcontextprotocol/node';
import type { AuthInfo } from '@modelcontextprotocol/server';
import {
  bearerAuthChallengeResponse,
  createMcpHandler,
  verifyBearerToken,
} from '@modelcontextprotocol/server';
import { patVerifier } from './pat-verifier.ts';
import { createPolarisMcpServer } from './server-factory.ts';

export const RESOURCE_METADATA_URL = 'http://localhost/.well-known/oauth-protected-resource/mcp';

const mcpHandler = createMcpHandler(createPolarisMcpServer, {
  onerror: (error) => console.error('[mcp]', error.message),
});
const nodeHandler = toNodeHandler(mcpHandler);

async function writeWebResponse(webResponse: globalThis.Response, res: Response): Promise<void> {
  res.status(webResponse.status);
  webResponse.headers.forEach((value, key) => res.setHeader(key, value));
  res.send(await webResponse.text());
}

@Controller()
export class McpController {
  @All('mcp')
  async handle(@Req() req: Request & { auth?: AuthInfo }, @Res() res: Response): Promise<void> {
    try {
      req.auth = await verifyBearerToken(req.headers.authorization, {
        verifier: patVerifier,
        resourceMetadataUrl: RESOURCE_METADATA_URL,
      });
    } catch (error) {
      await writeWebResponse(
        bearerAuthChallengeResponse(error, { resourceMetadataUrl: RESOURCE_METADATA_URL }),
        res,
      );
      return;
    }
    await nodeHandler(req, res, req.body);
  }
}

@Module({ controllers: [McpController] })
export class McpModule {}
