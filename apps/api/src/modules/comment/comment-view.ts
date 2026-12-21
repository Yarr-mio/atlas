import {
  type CommentPin,
  type CommentTarget,
  type CommentThread,
  CommentTargetType,
} from '@polaris/schema';
import type { CommentThreadStatus, Prisma } from '@/infra/prisma/index.ts';

const BASE64 = 'base64';

/** 쓴 순서(같은 시각이면 id, uuid v7) */
export const MESSAGE_ORDER: Prisma.CommentMessageOrderByWithRelationInput[] = [
  { createdAt: 'asc' },
  { id: 'asc' },
];

/** 대화 한 개가 읽는 칸. 지운 댓글은 빼고 쓴 순서대로 */
export const THREAD_SELECT = {
  id: true,
  documentId: true,
  relPosition: true,
  relEnd: true,
  itemKey: true,
  pinX: true,
  pinY: true,
  targetLabel: true,
  status: true,
  resolvedAt: true,
  createdAt: true,
  anchor: { select: { itemKey: true } },
  messages: {
    where: { deletedAt: null },
    orderBy: MESSAGE_ORDER,
    select: {
      id: true,
      bodyMd: true,
      createdAt: true,
      editedAt: true,
      author: { select: { id: true, name: true } },
    },
  },
} as const;

/** 대화가 살아 있다 = 지우지 않은 댓글이 하나라도 있다(원댓글을 지우면 모두 지운다) */
export const LIVE_THREAD = { messages: { some: { deletedAt: null } } } as const;

interface ThreadRow {
  id: string;
  documentId: string | null;
  relPosition: Uint8Array | null;
  relEnd: Uint8Array | null;
  itemKey: string | null;
  pinX: number | null;
  pinY: number | null;
  targetLabel: string | null;
  status: CommentThreadStatus;
  resolvedAt: Date | null;
  createdAt: Date;
  anchor: { itemKey: string } | null;
  messages: {
    id: string;
    bodyMd: string;
    createdAt: Date;
    editedAt: Date | null;
    author: { id: string; name: string };
  }[];
}

export function encodePosition(position: Uint8Array): string {
  return Buffer.from(position).toString(BASE64);
}

export function decodePosition(position: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(Buffer.from(position, BASE64));
}

function targetOf(row: ThreadRow): CommentTarget {
  if (row.itemKey !== null && row.pinX !== null && row.pinY !== null) {
    return {
      type: CommentTargetType.Pin,
      itemKey: row.itemKey,
      x: row.pinX,
      y: row.pinY,
    };
  }
  if (row.anchor) {
    return { type: CommentTargetType.Row, itemKey: row.anchor.itemKey };
  }
  if (row.relPosition && row.relEnd) {
    return {
      type: CommentTargetType.Text,
      position: encodePosition(row.relPosition),
      end: encodePosition(row.relEnd),
    };
  }
  if (row.relPosition) {
    return {
      type: CommentTargetType.Block,
      position: encodePosition(row.relPosition),
    };
  }
  throw new Error(`댓글 대화 ${row.id}에 대상이 없다`);
}

/** 핀 → 저장 칸 */
export function pinData({ itemKey, x, y }: CommentPin) {
  return { itemKey, pinX: x, pinY: y };
}

export function toCommentThread(row: ThreadRow): CommentThread {
  if (row.documentId === null) {
    throw new Error(`댓글 대화 ${row.id}에 문서가 없다`);
  }
  return {
    id: row.id,
    documentId: row.documentId,
    target: targetOf(row),
    targetLabel: row.targetLabel,
    status: row.status,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    messages: row.messages.map((message) => ({
      id: message.id,
      author: message.author,
      body: message.bodyMd,
      createdAt: message.createdAt.toISOString(),
      editedAt: message.editedAt?.toISOString() ?? null,
    })),
  };
}
