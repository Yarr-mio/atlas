import { PrdNodeType } from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import type { EditorState } from 'prosemirror-state';
import {
  absolutePositionToRelativePosition,
  relativePositionToAbsolutePosition,
  ySyncPluginKey,
} from 'y-prosemirror';
import * as Y from 'yjs';
import {
  decodeBlockPosition,
  followBlockPosition,
} from '@/editors/blocks/comments/lib/block-position';

/** 댓글을 다는 안쪽 블록(CM-1): 목록 항목 · 표 행. 그 밖은 맨 위 블록(문단 · 제목 · 인용 …) */
const INNER_BLOCKS: ReadonlySet<string> = new Set([
  PrdNodeType.enum.list_item,
  PrdNodeType.enum.table_row,
]);

type Mapping = Parameters<typeof relativePositionToAbsolutePosition>[3];

/** 라이브러리 반환 타입이 any라 좁힌다 */
const toRelativePosition = absolutePositionToRelativePosition as (
  pos: number,
  type: Y.XmlFragment,
  mapping: Mapping,
) => Y.RelativePosition;

/** ySyncPlugin 상태 중 여기서 읽는 것. 라이브러리 타입이 any라 좁힌다 */
interface SyncState {
  doc: Y.Doc;
  type: Y.XmlFragment;
  binding: { mapping: Mapping };
}

/** pos가 든 댓글 블록의 시작 위치. 가장 안쪽 목록 항목 · 표 행, 없으면 맨 위 블록 */
export function commentBlockAt(doc: Node, pos: number): number | null {
  if (doc.childCount === 0) {
    return null;
  }
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));
  for (let depth = $pos.depth; depth > 1; depth -= 1) {
    if (INNER_BLOCKS.has($pos.node(depth).type.name)) {
      return $pos.before(depth);
    }
  }
  if ($pos.depth >= 1) {
    return $pos.before(1);
  }
  const index = Math.min($pos.index(0), doc.childCount - 1);
  let start = 0;
  for (let child = 0; child < index; child += 1) {
    start += doc.child(child).nodeSize;
  }
  return start;
}

function syncOf(state: EditorState): SyncState | null {
  const sync = ySyncPluginKey.getState(state) as SyncState | undefined;
  const mapping = sync?.binding.mapping;
  // 내용이 있는데 아직 화면과 짝이 안 지어졌으면(첫 그리기 전) 자리를 셀 수 없다
  if (!sync || !mapping || (mapping.size === 0 && sync.type.length > 0)) {
    return null;
  }
  return sync;
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

/** 블록 시작 위치 → Yjs 상대 위치(base64). 앞에 글이 늘어도 그 블록을 따라간다 */
export function encodeBlockPosition(
  state: EditorState,
  blockPos: number,
): string | null {
  const sync = syncOf(state);
  if (!sync) {
    return null;
  }
  const relative = toRelativePosition(
    blockPos,
    sync.type,
    sync.binding.mapping,
  );
  return toBase64(Y.encodeRelativePosition(relative));
}

/**
 * Yjs 상대 위치(base64) → 이 편집기 안 댓글 블록의 시작 위치. 다른 편집기(절)의 위치면 null.
 * 블록이 지워졌으면 null: Yjs는 지운 항목의 위치를 다음 블록으로 옮기지만 댓글은 따라가지 않는다(CM-7).
 * 종류만 바꾼 블록(y-prosemirror가 새 항목으로 바꿔 넣음)은 그 새 블록에 붙는다
 */
export function resolveBlockPosition(
  state: EditorState,
  position: string,
): number | null {
  const sync = syncOf(state);
  const decoded = decodeBlockPosition(position);
  const relative = sync && decoded && followBlockPosition(sync.doc, decoded);
  if (!sync || !relative) {
    return null;
  }
  let absolute: number | null;
  try {
    absolute = relativePositionToAbsolutePosition(
      sync.doc,
      sync.type,
      relative,
      sync.binding.mapping,
    );
  } catch {
    return null;
  }
  return absolute === null ? null : commentBlockAt(state.doc, absolute + 1);
}

/** 위치 → 그 위치의 블록 시작별 묶음. 이 편집기 밖의 위치는 빠진다 */
export function groupByBlock<T extends { position: string }>(
  state: EditorState,
  marks: readonly T[],
): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const mark of marks) {
    const pos = resolveBlockPosition(state, mark.position);
    if (pos !== null) {
      groups.set(pos, [...(groups.get(pos) ?? []), mark]);
    }
  }
  return groups;
}
