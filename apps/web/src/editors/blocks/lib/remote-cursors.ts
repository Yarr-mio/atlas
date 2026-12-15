import type { PresenceUser } from '@polaris/schema';
import { type EditorState, Plugin, Selection } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import {
  relativePositionToAbsolutePosition,
  yCursorPlugin,
  ySyncPluginKey,
} from 'y-prosemirror';
import type { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { presenceUserOf } from '@/shared/collab';
import { PRESENCE_TOKEN } from '@/ui';

/** yCursorPlugin이 내 커서를 싣는 awareness 필드 */
const CURSOR_FIELD = 'cursor';
const COLOR_PROPERTY = '--block-remote-color';
export const REMOTE_CURSOR_CLASS = 'block-remote-cursor';
const LABEL_CLASS = 'block-remote-cursor-label';
const SELECTION_CLASS = 'block-remote-selection';
/** 줄바꿈이 커서 옆에서 일어나지 않게 감싸는 글자(y-prosemirror 기본 커서와 같음) */
const WORD_JOINER = '⁠';
/** 같은 자리의 다른 위젯(내 입력 등)보다 뒤에 둔다 */
const CURSOR_SIDE = 10;

type Mapping = Parameters<typeof relativePositionToAbsolutePosition>[3];

/** ySyncPlugin 상태 중 여기서 읽는 것. 라이브러리 타입이 any라 좁힌다 */
interface SyncState {
  doc: Y.Doc;
  type: Y.XmlFragment;
  binding: { mapping: Mapping };
}

interface CursorJson {
  anchor: unknown;
  head: unknown;
}

function cursorOf(value: unknown): CursorJson | null {
  return typeof value === 'object' &&
    value !== null &&
    'anchor' in value &&
    'head' in value
    ? value
    : null;
}

function colorStyle(user: PresenceUser): string {
  return `${COLOR_PROPERTY}: var(--color-${PRESENCE_TOKEN[user.color]})`;
}

/** 팀원 커서: 그 사람 색 세로줄 + 위에 이름표(C-13). 글 읽기에 끼지 않게 화면 읽기에서 뺀다 */
function cursorElement(user: PresenceUser): HTMLElement {
  const cursor = document.createElement('span');
  cursor.className = REMOTE_CURSOR_CLASS;
  cursor.setAttribute('style', colorStyle(user));
  cursor.setAttribute('aria-hidden', 'true');
  cursor.dataset.user = user.id;
  const label = document.createElement('span');
  label.className = LABEL_CLASS;
  label.textContent = user.name;
  cursor.append(WORD_JOINER, label, WORD_JOINER);
  return cursor;
}

/** 화면 문서 안에서 커서를 둘 수 있는 가장 가까운 자리. 빈 본문(Y 쪽 내용 없음)의 0은 첫 빈 문단 안으로 옮긴다 */
function nearestCursorPosition(state: EditorState, position: number): number {
  const within = Math.min(position, state.doc.content.size);
  return Selection.near(state.doc.resolve(within)).head;
}

/** 이 편집기 안에 있는 팀원 커서 · 선택. 다른 편집기 커서는 자리를 못 찾아(null) 빠진다 */
function remoteDecorations(
  state: EditorState,
  awareness: Awareness,
): DecorationSet {
  const sync = ySyncPluginKey.getState(state) as SyncState | undefined;
  const mapping = sync?.binding.mapping;
  // 내용이 있는데 아직 화면과 짝이 안 지어졌으면(첫 그리기 전) 자리를 셀 수 없다
  if (!sync || !mapping || (mapping.size === 0 && sync.type.length > 0)) {
    return DecorationSet.empty;
  }
  const toPosition = (json: unknown) => {
    const position = relativePositionToAbsolutePosition(
      sync.doc,
      sync.type,
      Y.createRelativePositionFromJSON(json),
      mapping,
    );
    return position === null ? null : nearestCursorPosition(state, position);
  };
  const decorations: Decoration[] = [];
  awareness.getStates().forEach((peer, clientId) => {
    const user = presenceUserOf(peer);
    const cursor = cursorOf(peer[CURSOR_FIELD]);
    if (clientId === awareness.clientID || !user || !cursor) {
      return;
    }
    const anchor = toPosition(cursor.anchor);
    const head = toPosition(cursor.head);
    if (anchor === null || head === null) {
      return;
    }
    decorations.push(
      Decoration.widget(head, () => cursorElement(user), {
        key: `${clientId}:${user.id}:${user.color}`,
        side: CURSOR_SIDE,
      }),
    );
    const from = Math.min(anchor, head);
    const to = Math.max(anchor, head);
    if (from < to) {
      decorations.push(
        Decoration.inline(
          from,
          to,
          { class: SELECTION_CLASS, style: colorStyle(user) },
          { inclusiveStart: false, inclusiveEnd: true },
        ),
      );
    }
  });
  return DecorationSet.create(state.doc, decorations);
}

/**
 * 팀원 커서 · 선택 · 이름표(C-13). 내 커서를 awareness에 싣고 바뀔 때 다시 그리는 일은 yCursorPlugin이 한다.
 * 그 플러그인의 기본 그리기는 색을 #rrggbb로만 받아 접속자 색 키(green …)마다 경고를 찍으므로 끄고,
 * 접속자 팝오버와 같은 사람 정보 · 색 토큰으로 여기서 그린다
 */
export function remoteCursors(awareness: Awareness): Plugin[] {
  return [
    yCursorPlugin(awareness, { awarenessStateFilter: () => false }) as Plugin,
    new Plugin({
      props: {
        decorations: (state) => remoteDecorations(state, awareness),
      },
    }),
  ];
}
