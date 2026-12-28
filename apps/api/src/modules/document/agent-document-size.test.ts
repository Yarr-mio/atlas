import { MARKDOWN_SHARE } from '@polaris/doc-model';
import { AGENT_DOCUMENT_MAX_BYTES, ErrorCode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { limitAgentWrite } from '@/modules/document/agent-document-size.ts';
import type { ContentReplacement } from '@/modules/document/live-documents.ts';

const HUGE = 'a'.repeat(AGENT_DOCUMENT_MAX_BYTES + 1);

/** 에이전트가 doc에 한 번 쓴다 */
function agentWrite(doc: Y.Doc, write: (doc: Y.Doc) => void): void {
  limitAgentWrite({
    meta: { actor: { userId: 'user-1', viaGrantId: 'grant-1' } },
    write,
  } as ContentReplacement).write(doc);
}

const insert = (text: string) => (doc: Y.Doc) => {
  doc.getText(MARKDOWN_SHARE).insert(0, text);
};

describe('limitAgentWrite', () => {
  it('작은 Markdown 문서라도 한 번에 상한을 넘기면 거절한다', () => {
    const doc = new Y.Doc();
    insert('짧은 글')(doc);
    expect(() => {
      agentWrite(doc, insert(HUGE));
    }).toThrow(expect.objectContaining({ code: ErrorCode.DocumentTooLarge }));
    expect(doc.getText(MARKDOWN_SHARE).toJSON()).toBe('짧은 글');
  });

  it('구조화 문서는 지워도 지운 표시가 남아 커지므로 막지 않는다', () => {
    const doc = new Y.Doc();
    const schemaA = (target: Y.Doc) =>
      target.getMap<Y.Map<unknown>>('schemas').get('a');
    doc.getMap('schemas').set('a', new Y.Map([['name', HUGE]]));
    agentWrite(doc, (target) => schemaA(target)?.set('deleted', true));
    expect(schemaA(doc)?.get('deleted')).toBe(true);
  });
});
