import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { ReactNode } from 'react';
import type * as Y from 'yjs';
import { BlockCommentMargin } from '@/editors/blocks/components/BlockCommentMargin';
import { BlockHandle } from '@/editors/blocks/components/BlockHandle';
import { useBlockComments } from '@/editors/blocks/comments/hooks/block-comments';
import { useBlockPointer } from '@/editors/blocks/hooks/use-block-pointer';
import type { BlockMenuItem } from '@/editors/blocks/lib/block-menu';
import type { BlockEditorSetup } from '@/editors/blocks/lib/create-block-view';
import { caretBox } from '@/editors/blocks/lib/overlay-position';
import { SlashMenuList } from '@/editors/blocks/components/SlashMenuList';
import { useBlockEditor } from '@/editors/blocks/hooks/use-block-editor';
import { useSlashMenu } from '@/editors/blocks/hooks/use-slash-menu';
import { useCollabAwareness } from '@/shared/collab';
import { cx } from '@/ui';
import 'prosemirror-view/style/prosemirror.css';
import '@/editors/blocks/components/block-editor.css';

const MENU_GAP = 4;

export interface BlockEditorProps {
  body: Y.XmlFragment;
  /** 편집 칸의 접근성 이름 */
  label: string;
  /** 화면을 만들 때 부르는 문서별 설정. 바뀌면 화면을 다시 만들므로 useCallback으로 넘긴다 */
  createSetup: () => BlockEditorSetup;
  /** `/` 메뉴 항목. blockMenuItems()에 문서가 더할 블록을 끼워 만든다 */
  menuItems: readonly BlockMenuItem[];
  /** 글 중간의 `/`에서도 메뉴를 열지(장애 리포트) */
  inlineSlash?: boolean;
  /** `@`로 멘션할 팀원 항목(장애 리포트). 없으면 `@`는 보통 글자다 */
  mentionItems?: readonly BlockMenuItem[];
  /** 왼쪽 블록 손잡이(PRD+6)를 둘지 */
  handle: boolean;
  /** 화면을 만들면 바로 입력을 받을지(정책 셀) */
  autoFocus?: boolean;
  /** 감싸개에 더할 class(문서별 모양) */
  className?: string;
  /** 편집기 위에 더 띄울 것(PRD 이미지 · 표 도구) */
  renderOverlay?: (view: EditorView, state: EditorState) => ReactNode;
  /** 블록 여백 댓글(CM-1)을 둘지. 댓글 기능(BlockCommentsProvider) 안에서만 그린다 */
  comments?: boolean;
}

interface CommentMarginSlotProps {
  view: EditorView | null;
  state: EditorState | null;
  hovered: number | null;
}

/** 댓글 기능(BlockCommentsProvider) 안이고 화면이 있을 때만 여백 댓글을 그린다 */
function CommentMarginSlot({ view, state, hovered }: CommentMarginSlotProps) {
  const comments = useBlockComments();
  return view && state && comments ? (
    <BlockCommentMargin
      view={view}
      state={state}
      comments={comments}
      hovered={hovered}
    />
  ) : null;
}

/**
 * 기획 문서 공통 블록 편집기: 바로 편집하는 본문(PRD-5) + `/` 메뉴(PRD-6) · 마크다운 단축(PRD-7) ·
 * 블록 맨 앞 Backspace · 블록 손잡이(PRD+6) · 팀원 커서(C-13). 문서마다 다른 점은 props로 받는다
 */
export function BlockEditor({
  body,
  label,
  createSetup,
  menuItems,
  inlineSlash,
  mentionItems,
  handle,
  autoFocus,
  className,
  renderOverlay,
  comments: commentsOn,
}: BlockEditorProps) {
  const awareness = useCollabAwareness();
  const { mount, view, state, menuKeysRef } = useBlockEditor({
    body,
    label,
    createSetup,
    awareness,
    autoFocus,
  });
  const menu = useSlashMenu(view, state, menuKeysRef, {
    items: menuItems,
    inline: inlineSlash,
    mentions: mentionItems,
  });
  const pointer = useBlockPointer(view, state, handle);
  const menuBox = view && menu ? caretBox(view, menu.slash.to) : null;

  return (
    <div className={cx('block-editor relative', className)} {...pointer.events}>
      <div ref={mount} />
      {handle && (
        <BlockHandle
          view={view}
          target={pointer.blockHandle.target}
          onMenuOpenChange={pointer.blockHandle.onMenuOpenChange}
        />
      )}
      {menu && menuBox && (
        <SlashMenuList
          menu={menu}
          top={menuBox.bottom + MENU_GAP}
          left={menuBox.left}
        />
      )}
      {view && state && renderOverlay?.(view, state)}
      {commentsOn && (
        <CommentMarginSlot
          view={view}
          state={state}
          hovered={pointer.hovered}
        />
      )}
    </div>
  );
}
