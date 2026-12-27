import { qaIncidentSectionBody } from '@polaris/doc-model';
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
import { FieldPanel } from '@/editors/incident/components/FieldPanel';
import { useIncidentEditor } from '@/editors/incident/hooks/incident-editor-context';
import { openField } from '@/editors/incident/lib/field-panel-plugin';
import { incidentBodySetup } from '@/editors/incident/lib/incident-body-setup';
import {
  incidentMentionItems,
  incidentMenuItems,
} from '@/editors/incident/lib/incident-menu-items';
import { PrdBodyOverlay } from '@/editors/prd';
import 'prosemirror-tables/style/tables.css';
import '@/editors/prd/components/prd-editor.css';
import '@/editors/incident/components/incident-editor.css';

export interface IncidentSectionEditorProps {
  doc: Y.Doc;
  sectionId: string;
  /** 절 제목, 편집 칸의 접근성 이름에 씀 */
  heading: string;
}

function renderOverlay(view: EditorView, state: EditorState): ReactNode {
  const field = openField(state);
  return (
    <>
      <PrdBodyOverlay view={view} state={state} />
      {field && <FieldPanel key={field.pos} view={view} field={field} />}
    </>
  );
}

/** 절 본문 편집기, `/` 메뉴와 칸 입력 창 포함 */
export function IncidentSectionEditor({
  doc,
  sectionId,
  heading,
}: IncidentSectionEditorProps) {
  const { tools, members } = useIncidentEditor();
  const body = useMemo(
    () => qaIncidentSectionBody(doc, sectionId),
    [doc, sectionId],
  );
  const toolsRef = useRef(tools);
  useLayoutEffect(() => {
    toolsRef.current = tools;
  });
  const createSetup = useCallback(
    () => incidentBodySetup(() => toolsRef.current),
    [],
  );
  const menuItems = useMemo(
    () => incidentMenuItems(tools.pickImage),
    [tools.pickImage],
  );
  const mentionItems = useMemo(() => incidentMentionItems(members), [members]);
  return body ? (
    <BlockEditor
      body={body}
      label={`${heading} 본문`}
      createSetup={createSetup}
      menuItems={menuItems}
      inlineSlash
      mentionItems={mentionItems}
      handle
      className="prd-body incident-body"
      renderOverlay={renderOverlay}
    />
  ) : null;
}
