import {
  prdSectionBody,
  prdSectionTitle,
  type PrdSectionView,
} from '@polaris/doc-model';
import { PRD_SECTIONS } from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import { type EditorState, NodeSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import type * as Y from 'yjs';
import {
  BlockEditor,
  boxWithinEditor,
  type OverlayBox,
} from '@/editors/blocks';
import { ImageToolbar } from '@/editors/prd/components/ImageToolbar';
import {
  type PrdBodyHandlers,
  prdBodySetup,
} from '@/editors/prd/lib/prd-body-setup';
import { prdMenuItems } from '@/editors/prd/lib/prd-menu-items';
import { prdNodes } from '@/editors/prd/lib/prd-schema';
import { sectionHeadingId } from '@/editors/prd/lib/section-anchor';
import { inputHint } from '@/editors/prd/lib/section-hint';
import { TableToolbar } from '@/editors/prd/components/TableToolbar';

function placeholderOf(section: PrdSectionView): string {
  return inputHint(PRD_SECTIONS[section.key].hint);
}

export interface ImageTools extends PrdBodyHandlers {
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
  const title = prdSectionTitle(section);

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

/** 편집기 위에 띄울 PRD 도구: 고른 이미지의 배치 도구 · 커서가 든 표의 행 · 열 추가 */
function renderPrdOverlay(view: EditorView, state: EditorState): ReactNode {
  const image = selectedImage(view, state);
  const tableBox = image ? null : currentTableBox(view, state);
  return (
    <>
      {image && (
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
      {tableBox && <TableToolbar view={view} box={tableBox} />}
    </>
  );
}

function SectionBody({
  body,
  label,
  placeholderText,
  tools,
}: SectionBodyProps) {
  const toolsRef = useRef(tools);
  useLayoutEffect(() => {
    toolsRef.current = tools;
  });
  const createSetup = useCallback(
    () => prdBodySetup(placeholderText, () => toolsRef.current),
    [placeholderText],
  );
  const menuItems = useMemo(
    () => prdMenuItems(tools.pickImage),
    [tools.pickImage],
  );

  return (
    <BlockEditor
      body={body}
      label={`${label} 본문`}
      createSetup={createSetup}
      menuItems={menuItems}
      handle
      comments
      className="prd-body"
      renderOverlay={renderPrdOverlay}
    />
  );
}
