import type { ImportIssue } from '@/editors/erd/exchange/lib/import-issue';
import { sourceOf } from '@/editors/erd/exchange/lib/statements';
import type { Token } from '@/editors/erd/exchange/lib/tokens';

const SNIPPET_MAX = 60;
const ELLIPSIS = '…';
/** 1MB 파일도 1초 안팎에 읽는다. 느린 컴퓨터의 여유를 두고, 이보다 길면 멈춘 것으로 본다 */
const READ_LIMIT_MS = 10_000;

/** 읽는 데 너무 오래 걸려 그만뒀다 */
export class ReadTooLongError extends Error {}

/** 못 읽은 줄 · 건너뛴 줄을 모은다 */
export class IssueLog {
  readonly issues: ImportIssue[] = [];
  private readonly deadline = performance.now() + READ_LIMIT_MS;

  constructor(readonly text: string) {}

  /** 줄 · 필드를 하나 읽을 때마다 부른다. 오래 걸리는 파일이 화면을 끝없이 멈추지 않게 한다 */
  tick(): void {
    if (performance.now() > this.deadline) {
      throw new ReadTooLongError();
    }
  }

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
