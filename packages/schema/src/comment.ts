import { z } from 'zod';
import { DocumentVersionParam } from './version.ts';

export const COMMENT_BODY_MAX = 5000;
/** 블록 위치(Yjs 상대 위치를 base64로)의 최대 길이 */
export const COMMENT_POSITION_MAX = 512;
/** 대상 이름(창 제목 · 받은함 멘션 항목)의 최대 길이 */
export const COMMENT_TARGET_LABEL_MAX = 200;
const MENTION_NAME_MAX = 80;

/** 댓글 본문의 멘션 표기: `@[이름](mention:<사용자 id>)`. 화면에는 `@이름`으로 보인다(CM-3) */
const MENTION_PATTERN = new RegExp(
  `@\\[([^\\]\\n]{1,${MENTION_NAME_MAX}})\\]\\(mention:([0-9a-f-]{36})\\)`,
  'g',
);
const UserId = z.uuid();

export function mentionToken(name: string, userId: string): string {
  return `@[${name.replaceAll(']', '')}](mention:${userId})`;
}

/** 본문에서 멘션된 사용자 id(겹침 없이, 나온 순서) */
export function parseMentionIds(body: string): string[] {
  const ids = [...body.matchAll(MENTION_PATTERN)]
    .map(([, , id]) => id)
    .filter((id): id is string => UserId.safeParse(id).success);
  return [...new Set(ids)];
}

/**
 * 멘션 표기마다 바꿔 쓴다(서버가 저장 전에 이름을 팀원 이름으로 맞추고, 팀원이 아니면 글로 바꾼다).
 * replace는 (표기의 이름, 사용자 id) → 그 자리에 둘 글
 */
export function rewriteMentions(
  body: string,
  replace: (name: string, userId: string) => string,
): string {
  return body.replace(MENTION_PATTERN, (_token, name: string, userId: string) =>
    replace(name, userId),
  );
}

export const CommentSegmentType = { Text: 'text', Mention: 'mention' } as const;

export type CommentSegment =
  | { type: typeof CommentSegmentType.Text; text: string }
  | {
      type: typeof CommentSegmentType.Mention;
      name: string;
      userId: string;
    };

/** 본문을 글 · 멘션 조각으로(화면 그리기용) */
export function commentSegments(body: string): CommentSegment[] {
  const segments: CommentSegment[] = [];
  let last = 0;
  for (const match of body.matchAll(MENTION_PATTERN)) {
    const [token, name = '', userId = ''] = match;
    if (match.index > last) {
      segments.push({
        type: CommentSegmentType.Text,
        text: body.slice(last, match.index),
      });
    }
    segments.push({ type: CommentSegmentType.Mention, name, userId });
    last = match.index + token.length;
  }
  if (last < body.length) {
    segments.push({ type: CommentSegmentType.Text, text: body.slice(last) });
  }
  return segments;
}

/** 멘션 표기를 `@이름`으로 바꾼 글(받은함 미리보기) */
export function commentPlainText(body: string): string {
  return commentSegments(body)
    .map((segment) =>
      segment.type === CommentSegmentType.Text
        ? segment.text
        : `@${segment.name}`,
    )
    .join('');
}

export const CommentBody = z.string().trim().min(1).max(COMMENT_BODY_MAX);

export const CommentTargetType = {
  Block: 'block',
  Row: 'row',
  Pin: 'pin',
  Text: 'text',
} as const;

/** 요소 안 상대 위치(왼쪽 위 0 ~ 오른쪽 아래 1). 요소를 옮기거나 키워도 같은 자리를 가리킨다 */
const PinRatio = z.number().min(0).max(1);

/** 캔버스 댓글 핀(CM-1b): 요소(캔버스 노드 id = 문서 항목 id)와 그 안의 상대 위치 */
export const CommentPin = z.object({
  type: z.literal(CommentTargetType.Pin),
  itemKey: z.uuid(),
  x: PinRatio,
  y: PinRatio,
});
export type CommentPin = z.infer<typeof CommentPin>;

/** 본문 블록 위치: Yjs 상대 위치를 base64로(CM-1) */
const CommentBlockPosition = z.base64().min(1).max(COMMENT_POSITION_MAX);

/**
 * 개발 문서 본문(Markdown Y.Text)에서 고른 글(W11-07 I01): 시작 · 끝의 Yjs 상대 위치(base64).
 * 고른 글을 모두 지우면 범위가 비어 대화를 숨기고, ⌘Z로 되살리면 다시 보인다(CM-7)
 */
export const CommentTextRange = z.object({
  type: z.literal(CommentTargetType.Text),
  position: CommentBlockPosition,
  end: CommentBlockPosition,
});
export type CommentTextRange = z.infer<typeof CommentTextRange>;

/**
 * 댓글을 다는 곳: 본문 블록은 Yjs 상대 위치(CM-1), 요구사항 표 행은 그 행(anchor의 item_key),
 * 캔버스 요소는 핀(CM-1b)
 */
export const CommentTarget = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(CommentTargetType.Block),
    position: CommentBlockPosition,
  }),
  z.object({ type: z.literal(CommentTargetType.Row), itemKey: z.uuid() }),
  CommentPin,
  CommentTextRange,
]);
export type CommentTarget = z.infer<typeof CommentTarget>;

/**
 * 대화를 만들 때 함께 저장하는 대상 이름(CM-4, W10 결정 3+): FR 행 "FR-01 · 공고 저장",
 * 문단은 절 이름 "1. 개요", 캔버스 핀은 요소 이름. 대상이 바뀌거나 지워져도 받은함에서 읽힌다
 */
export const CommentTargetLabel = z
  .string()
  .trim()
  .min(1)
  .max(COMMENT_TARGET_LABEL_MAX);

export const CommentThreadStatus = z.enum(['open', 'resolved']);
export type CommentThreadStatus = z.infer<typeof CommentThreadStatus>;

const CommentPerson = z.object({ id: z.uuid(), name: z.string() });

export const CommentMessage = z.object({
  id: z.uuid(),
  author: CommentPerson,
  body: z.string(),
  createdAt: z.iso.datetime(),
  /** 고친 시각. 있으면 "수정됨" */
  editedAt: z.iso.datetime().nullable(),
});
export type CommentMessage = z.infer<typeof CommentMessage>;

/** 대화 하나: 첫 댓글(원댓글) + 답글. 지운 댓글은 빠진다 */
export const CommentThread = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  target: CommentTarget,
  /** 만들 때의 대상 이름. 이름 없이 만든 대화는 null */
  targetLabel: z.string().nullable(),
  status: CommentThreadStatus,
  resolvedAt: z.iso.datetime().nullable(),
  messages: z.array(CommentMessage).min(1),
  createdAt: z.iso.datetime(),
});
export type CommentThread = z.infer<typeof CommentThread>;

export const CommentThreadList = z.object({ items: z.array(CommentThread) });
export type CommentThreadList = z.infer<typeof CommentThreadList>;

export const CreateCommentThreadInput = z.object({
  target: CommentTarget,
  targetLabel: CommentTargetLabel.optional(),
  body: CommentBody,
});
export type CreateCommentThreadInput = z.infer<typeof CreateCommentThreadInput>;

export const CommentBodyInput = z.object({ body: CommentBody });

/** 핀 옮기기(CM+1): 새 요소 · 상대 위치 */
export const MoveCommentPinInput = z.object({
  pin: CommentPin,
  targetLabel: CommentTargetLabel.optional(),
});
export type MoveCommentPinInput = z.infer<typeof MoveCommentPinInput>;

/**
 * 블록 · 글 범위 대화의 위치 고치기(CM-7, W10 결정 3): 블록 종류를 바꾸거나 ⌘Z로 되살려 가리키던 항목이 바뀌면
 * 웹이 새 위치로 한 번 다시 저장한다. 새로 읽은 문서에서도 그 자리에 붙는다
 */
export const MoveCommentBlockInput = z.object({
  position: CommentBlockPosition,
  /** 글 범위 대화(개발 문서)만: 끝 위치 */
  end: CommentBlockPosition.optional(),
});
export type MoveCommentBlockInput = z.infer<typeof MoveCommentBlockInput>;
export type CommentBodyInput = z.infer<typeof CommentBodyInput>;

export const CommentDocumentParam = DocumentVersionParam;
export type CommentDocumentParam = z.infer<typeof CommentDocumentParam>;

export const CommentThreadParam = CommentDocumentParam.extend({
  threadId: z.uuid(),
});
export type CommentThreadParam = z.infer<typeof CommentThreadParam>;

export const CommentMessageParam = CommentThreadParam.extend({
  messageId: z.uuid(),
});
export type CommentMessageParam = z.infer<typeof CommentMessageParam>;

/** 블록 하나의 미해결 대화 수(여백 개수 버튼, AC-PE-24) */
export function openThreadCount(threads: readonly CommentThread[]): number {
  return threads.filter(
    ({ status }) => status === CommentThreadStatus.enum.open,
  ).length;
}
