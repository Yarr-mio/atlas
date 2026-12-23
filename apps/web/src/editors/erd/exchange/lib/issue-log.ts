import type { ImportIssue } from '@/editors/erd/exchange/lib/import-issue';
import { sourceOf } from '@/editors/erd/exchange/lib/statements';
import type { Token } from '@/editors/erd/exchange/lib/tokens';

const SNIPPET_MAX = 60;
const ELLIPSIS = '…';

/** 못 읽은 줄 · 건너뛴 줄을 모은다 */
export class IssueLog {
  readonly issues: ImportIssue[] = [];

  constructor(readonly text: string) {}

  unread(tokens: readonly Token[]): void {
    const source = sourceOf(this.text, tokens);
    const snippet =
      source.length > SNIPPET_MAX
        ? `${source.slice(0, SNIPPET_MAX)}${ELLIPSIS}`
        : source;
    this.add(tokens, `읽지 못했습니다: ${snippet}`, true);
  }

  skipped(tokens: readonly Token[], message: string): void {
    this.add(tokens, message, false);
  }

  private add(
    tokens: readonly Token[],
    message: string,
    unread: boolean,
  ): void {
    this.issues.push({ line: tokens[0]?.line ?? 1, message, unread });
  }
}
