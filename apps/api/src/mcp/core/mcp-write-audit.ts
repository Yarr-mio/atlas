import { Inject, Injectable, Logger } from '@nestjs/common';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';

/** 감사 로그에 옮겨 적는 칸. 키 · 번호 · ID뿐이라 문서나 이슈의 내용은 남지 않는다 */
const REF_KEYS = [
  'projectKey',
  'id',
  'number',
  'issueNumber',
  'documentId',
  'devDocId',
  'qaCaseId',
  'bugId',
  'threadId',
  'changeId',
  'endpointId',
  'schemaId',
  'sourceDocumentId',
  'sourceItemId',
  'targetDocumentId',
  'targetItemId',
] as const;

type Refs = Record<string, string | number>;

function refsOf(value: unknown): Refs {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  const source = value as Record<string, unknown>;
  return Object.fromEntries(
    REF_KEYS.flatMap((key) => {
      const ref = source[key];
      return typeof ref === 'string' || typeof ref === 'number'
        ? [[key, ref]]
        : [];
    }),
  );
}

export interface McpWriteCall {
  tool: string;
  args: unknown;
  /** 도구가 돌려준 결과. 새로 만든 것의 번호 · ID를 여기서 얻는다 */
  data: unknown;
}

/** 성공한 MCP 쓰기를 감사 로그에 남긴다. 쓰기 도구가 늘어도 빠지지 않게 도구 등록 자리에서 한 번에 부른다 */
@Injectable()
export class McpWriteAudit {
  private readonly logger = new Logger(McpWriteAudit.name);
  private readonly audits: AuditService;

  constructor(@Inject(AuditService) audits: AuditService) {
    this.audits = audits;
  }

  /** 쓰기는 이미 반영됐으므로 기록에 실패해도 도구 결과는 성공으로 두고 서버 로그에 남긴다 */
  async record(
    principal: McpPrincipal,
    { tool, args, data }: McpWriteCall,
  ): Promise<void> {
    try {
      await this.audits.recordAgentWrite({
        workspaceId: principal.actor.workspaceId,
        userId: principal.actor.userId,
        grantId: principal.grantId,
        tool,
        refs: { ...refsOf(data), ...refsOf(args) },
      });
    } catch (error) {
      this.logger.error(
        { err: error, tool, grantId: principal.grantId },
        'MCP 쓰기 감사 로그를 남기지 못했다',
      );
    }
  }
}
