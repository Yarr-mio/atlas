import type { CommentThread, CommentThreadList } from '@polaris/schema';
import { expect } from 'vitest';
import { InboxFixture } from './inbox-fixture.ts';
import type { VersionTeam } from './version-fixture.ts';

const OK = 200;
const CREATED = 201;
const THREADS = 'comment-threads';
/** 블록 위치 자리(서버는 내용을 해석하지 않는다) */
export const BLOCK = { type: 'block', position: 'AQIDBA==' } as const;

/** 댓글 통합 테스트: 팀 · PRD 문서 하나 · 댓글 API · 받은함 */
export class CommentFixture {
  readonly inbox: InboxFixture;

  private constructor(inbox: InboxFixture) {
    this.inbox = inbox;
  }

  static async start(): Promise<CommentFixture> {
    return new CommentFixture(await InboxFixture.start());
  }

  stop(): Promise<void> {
    return this.inbox.stop();
  }

  get fx() {
    return this.inbox.fx;
  }

  /** writer(민석) · 하늘 · 지은, 저장한 PRD 하나 */
  async team() {
    const writer = await this.fx.team();
    const haneul = await this.fx.member(writer, '하늘');
    const jieun = await this.fx.member(writer, '지은');
    await this.fx.save(writer);
    return { writer, haneul, jieun };
  }

  call(caller: VersionTeam, path = '', body?: unknown, method?: string) {
    return this.fx.call(caller, `${THREADS}${path}`, { body, method });
  }

  async create(
    caller: VersionTeam,
    body: string,
    target: unknown = BLOCK,
  ): Promise<CommentThread> {
    const res = await this.call(caller, '', { target, body });
    expect(res.status).toBe(CREATED);
    return (await res.json()) as CommentThread;
  }

  async reply(
    caller: VersionTeam,
    threadId: string,
    body: string,
  ): Promise<CommentThread> {
    const res = await this.call(caller, `/${threadId}/messages`, { body });
    expect(res.status).toBe(CREATED);
    return (await res.json()) as CommentThread;
  }

  async threads(caller: VersionTeam): Promise<CommentThread[]> {
    const res = await this.call(caller);
    expect(res.status).toBe(OK);
    return ((await res.json()) as CommentThreadList).items;
  }

  message(caller: VersionTeam, threadId: string, messageId: string) {
    return `/${threadId}/messages/${messageId}`;
  }

  edit(caller: VersionTeam, threadId: string, messageId: string, body: string) {
    return this.call(
      caller,
      this.message(caller, threadId, messageId),
      { body },
      'PATCH',
    );
  }

  remove(caller: VersionTeam, threadId: string, messageId: string) {
    return this.call(
      caller,
      this.message(caller, threadId, messageId),
      undefined,
      'DELETE',
    );
  }

  setStatus(caller: VersionTeam, threadId: string, action: string) {
    return this.call(caller, `/${threadId}/${action}`, undefined, 'POST');
  }
}
