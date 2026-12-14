import { prdSectionBody, type PrdSectionView } from '@polaris/doc-model';
import { PRD_SECTIONS } from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import { type EditorState, NodeSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { type ReactNode, useMemo } from 'react';
import type * as Y from 'yjs';
import { BlockHandle } from '@/editors/prd/BlockHandle';
import { ImageToolbar } from '@/editors/prd/ImageToolbar';
import {
  boxWithinEditor,
  caretBox,
  type OverlayBox,
} from '@/editors/prd/overlay-position';
import { prdNodes } from '@/editors/prd/prd-schema';
import { sectionHeadingId } from '@/editors/prd/section-anchor';
import { inputHint } from '@/editors/prd/section-hint';
import { SlashMenuList } from '@/editors/prd/SlashMenuList';
import { TableToolbar } from '@/editors/prd/TableToolbar';
import type { SectionEditorHandlers } from '@/editors/prd/create-section-view';
import { useBlockHandle } from '@/editors/prd/use-block-handle';
import { useSectionEditor } from '@/editors/prd/use-section-editor';
import { type SlashMenu, useSlashMenu } from '@/editors/prd/use-slash-menu';
import { useCollabAwareness } from '@/shared/collab';

const MENU_GAP = 4;

function placeholderOf(section: PrdSectionView): string {
  return inputHint(PRD_SECTIONS[section.key].hint);
}

export interface ImageTools extends SectionEditorHandlers {
  /** `/이미지`: 파일 고르는 창을 열고 고르면 커서 자리에 넣는다 */
  pickImage: (view: EditorView) => void;
}

interface SelectedImage {
  pos: number;
  node: Node;
  box: OverlayBox;
  renderedWidth: number;
  maxWidth: number;
}

function selectedImage(
  view: EditorView,
  state: EditorState,
): SelectedImage | null {
  const { selection } = state;
  if (
    !(selection instanceof NodeSelection) ||
    selection.node.type !== prdNodes.image
  ) {
    return null;
  }
  const dom = view.nodeDOM(selection.from);
  const img = dom instanceof HTMLElement ? dom.querySelector('img') : null;
  if (!(dom instanceof HTMLElement) || !img) {
    return null;
  }
  const rect = img.getBoundingClientRect();
  return {
    pos: selection.from,
    node: selection.node,
    box: boxWithinEditor(view, rect),
    renderedWidth: rect.width,
    maxWidth: dom.clientWidth,
  };
}

/** 커서가 든 표의 상자. 표 밖이면 null */
function currentTableBox(
  view: EditorView,
  state: EditorState,
): OverlayBox | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type === prdNodes.table) {
      const dom = view.nodeDOM($from.before(depth));
      return dom instanceof HTMLElement
        ? boxWithinEditor(view, dom.getBoundingClientRect())
        : null;
    }
  }
  return null;
}

export interface SectionEditorProps {
  doc: Y.Doc;
  section: PrdSectionView;
  tools: ImageTools;
  /** 제목과 본문 사이(4 · 6 · 11절의 표) */
  beforeBody?: ReactNode;
}

/** 절 하나: 제목 + 바로 편집하는 본문(PRD-5) + `/` 메뉴 · 블록 손잡이 · 이미지 · 표 도구 */
export function SectionEditor({
  doc,
  section,
  tools,
  beforeBody,
}: SectionEditorProps) {
  const body = useMemo(
    () => prdSectionBody(doc, section.id),
    [doc, section.id],
  );
  const headingId = sectionHeadingId(section.id);
  const title = `${section.number}. ${section.title}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="scroll-mt-4 text-h1 font-semibold">
        {title}
      </h2>
      {beforeBody}
      {body && (
        <SectionBody
          body={body}
          label={title}
          placeholderText={placeholderOf(section)}
          tools={tools}
        />
      )}
    </section>
  );
}

interface SectionBodyProps {
  body: Y.XmlFragment;
  label: string;
  placeholderText: string;
  tools: ImageTools;
}

interface Overlays {
  menuBox: OverlayBox | null;
  image: SelectedImage | null;
  tableBox: OverlayBox | null;
}

/** 편집기 위에 띄울 것: `/` 메뉴 자리 · 고른 이미지 · 커서가 든 표 */
function overlaysOf(
  view: EditorView,
  state: EditorState,
  menu: SlashMenu | null,
): Overlays {
  const image = selectedImage(view, state);
  return {
    menuBox: menu ? caretBox(view, menu.slash.to) : null,
    image,
    tableBox: image ? null : currentTableBox(view, state),
  };
}

const NO_OVERLAYS: Overlays = { menuBox: null, image: null, tableBox: null };

function SectionBody({
  body,
  label,
  placeholderText,
  tools,
}: SectionBodyProps) {
  const awareness = useCollabAwareness();
  const { mount, view, state, menuKeysRef } = useSectionEditor({
    body,
    label,
    placeholderText,
    handlers: tools,
    awareness,
  });
  const menu = useSlashMenu(view, state, menuKeysRef, tools.pickImage);
  const handle = useBlockHandle(view, state);
  const { menuBox, image, tableBox } =
    view && state ? overlaysOf(view, state, menu) : NO_OVERLAYS;

  return (
    <div className="prd-body relative" {...handle.events}>
      <div ref={mount} />
      <BlockHandle
        view={view}
        target={handle.target}
        onMenuOpenChange={handle.onMenuOpenChange}
      />
      {menu && menuBox && (
        <SlashMenuList
          menu={menu}
          top={menuBox.bottom + MENU_GAP}
          left={menuBox.left}
        />
      )}
      {view && image && (
        <ImageToolbar
          key={image.pos}
          view={view}
          pos={image.pos}
          node={image.node}
          box={image.box}
          renderedWidth={image.renderedWidth}
          maxWidth={image.maxWidth}
        />
      )}
      {view && tableBox && <TableToolbar view={view} box={tableBox} />}
    </div>
  );
}
