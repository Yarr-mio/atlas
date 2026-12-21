import {
  type CommentThread,
  CommentThreadStatus,
  CreateCommentThreadInput,
  CommentBodyInput,
  CommentTargetType,
  MoveCommentBlockInput,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const CREATED = 201;
const THREADS_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/documents\/([^/]+)\/comment-threads(?:\/([^/]+))?(?:\/(messages|resolve|reopen|position))?$/;
const MEMBERS_PATH = /^\/workspaces\/[^/]+\/members$/;
const Action = {
  Messages: 'messages',
  Resolve: 'resolve',
  Position: 'position',
} as const;

export interface FakePerson {
  id: string;
  name: string;
  email: string;
}

/** 댓글 API를 메모리에서 흉내 낸다. 새 댓글은 author가 쓴 것으로 남는다 */
export interface FakeComments {
  threads: CommentThread[];
  author: FakePerson;
  members: FakePerson[];
}

export function fakeComments(
  author: FakePerson,
  members: FakePerson[],
): FakeComments {
  return { threads: [], author, members };
}

function message(store: FakeComments, body: string) {
  return {
    id: crypto.randomUUID(),
    author: { id: store.author.id, name: store.author.name },
    body,
    createdAt: new Date().toISOString(),
    editedAt: null,
  };
}

function setStatus(thread: CommentThread, action: string | undefined) {
  const resolved = action === Action.Resolve;
  thread.status = resolved
    ? CommentThreadStatus.enum.resolved
    : CommentThreadStatus.enum.open;
  thread.resolvedAt = resolved ? new Date().toISOString() : null;
}

function replyMembers(store: FakeComments): ApiReply {
  return {
    body: {
      items: store.members.map(({ id, name, email }) => ({
        userId: id,
        name,
        email,
        avatarUrl: null,
        role: 'member',
      })),
    },
  };
}

/** 팀원 목록 · 댓글 대화 목록 · 만들기 · 답글 · 해결 · 다시 열기 · 블록 위치 고치기. 그 밖은 undefined */
export function replyComments(
  store: FakeComments,
  call: ApiCall,
): ApiReply | undefined {
  if (MEMBERS_PATH.test(call.path)) {
    return replyMembers(store);
  }
  const match = THREADS_PATH.exec(call.path);
  if (!match) {
    return undefined;
  }
  const [, documentId = '', threadId, action] = match;
  const thread = store.threads.find(({ id }) => id === threadId);
  if (!threadId) {
    if (call.method === HttpMethod.Get) {
      return { body: { items: store.threads } };
    }
    const input = CreateCommentThreadInput.parse(call.body);
    const created: CommentThread = {
      id: crypto.randomUUID(),
      documentId,
      target: input.target,
      targetLabel: input.targetLabel ?? null,
      status: CommentThreadStatus.enum.open,
      resolvedAt: null,
      messages: [message(store, input.body)],
      createdAt: new Date().toISOString(),
    };
    store.threads.push(created);
    return { status: CREATED, body: created };
  }
  if (!thread) {
    return { status: HttpStatus.NotFound, body: { code: 'request.not_found' } };
  }
  return replyThread(store, thread, call, action);
}

/** 대화 하나: 읽기 · 답글 · 블록 위치 고치기 · 해결 · 다시 열기 */
function replyThread(
  store: FakeComments,
  thread: CommentThread,
  call: ApiCall,
  action: string | undefined,
): ApiReply {
  if (action === Action.Messages) {
    thread.messages.push(
      message(store, CommentBodyInput.parse(call.body).body),
    );
    return { status: CREATED, body: thread };
  }
  if (action === Action.Position) {
    const { position, end } = MoveCommentBlockInput.parse(call.body);
    thread.target =
      end === undefined
        ? { type: CommentTargetType.Block, position }
        : { type: CommentTargetType.Text, position, end };
    return { status: HttpStatus.NoContent };
  }
  if (action) {
    setStatus(thread, action);
    return { status: HttpStatus.NoContent };
  }
  return { body: thread };
}
