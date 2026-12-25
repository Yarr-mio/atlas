import {
  prdSectionBody,
  prdSectionTitle,
  type PrdSectionView,
} from '@polaris/doc-model';
import { PRD_SECTIONS } from '@polaris/schema';
import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import type * as Y from 'yjs';
import { BlockEditor } from '@/editors/blocks';
import { PrdBodyOverlay } from '@/editors/prd/components/PrdBodyOverlay';
import {
  type PrdBodyHandlers,
  prdBodySetup,
} from '@/editors/prd/lib/prd-body-setup';
import { prdMenuItems } from '@/editors/prd/lib/prd-menu-items';
import { sectionHeadingId } from '@/editors/prd/lib/section-anchor';
import { inputHint } from '@/editors/prd/lib/section-hint';

function placeholderOf(section: PrdSectionView): string {
  return inputHint(PRD_SECTIONS[section.key].hint);
}

export interface ImageTools extends PrdBodyHandlers {
  /** `/이미지`: 파일 고르는 창을 열고 고르면 커서 자리에 넣는다 */
  pickImage: (view: EditorView) => void;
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

function renderPrdOverlay(view: EditorView, state: EditorState): ReactNode {
  return <PrdBodyOverlay view={view} state={state} />;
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
