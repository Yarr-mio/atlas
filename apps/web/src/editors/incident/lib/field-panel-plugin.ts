import {
  QA_INCIDENT_FIELD_NODE,
  type QaIncidentFieldAttrs,
  QaIncidentFieldKind,
} from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import {
  type EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
} from 'prosemirror-state';
import type { EditorProps, EditorView } from 'prosemirror-view';
import { initialFieldValue } from '@/editors/incident/lib/field-tone';
import { webLinkAt } from '@/editors/incident/lib/web-link-plugin';

const OPEN_KEY = 'Enter';

/** 고른 칸의 입력 창이 열렸는지, 방향키로 지나가기만 하면 열지 않음 */
const panelKey = new PluginKey<boolean>('incident-field-panel');

export interface SelectedField {
  readonly pos: number;
  readonly node: Node;
}

function selectedField({ selection }: EditorState): SelectedField | null {
  return selection instanceof NodeSelection &&
    selection.node.type.name === QA_INCIDENT_FIELD_NODE
    ? { pos: selection.from, node: selection.node }
    : null;
}

/** 입력 창을 띄울 칸, 닫혀 있으면 null */
export function openField(state: EditorState): SelectedField | null {
  return panelKey.getState(state) ? selectedField(state) : null;
}

function openPanelAt(view: EditorView, pos: number): void {
  const { tr } = view.state;
  view.dispatch(
    tr.setSelection(NodeSelection.create(tr.doc, pos)).setMeta(panelKey, true),
  );
}

type ClickOnHandler = NonNullable<EditorProps['handleClickOn']>;

/** 누른 칸의 입력 창 열기, 빠르게 여러 번 눌러도 같음, 칸 안의 링크는 제외 */
const openClicked: ClickOnHandler = (...[view, , node, nodePos, event]) => {
  if (node.type.name !== QA_INCIDENT_FIELD_NODE) {
    return false;
  }
  if (webLinkAt(event.target) !== null) {
    return true;
  }
  openPanelAt(view, nodePos);
  return true;
};

/** 칸 클릭과 Enter로 입력 창 열기 */
export function fieldPanelPlugin(): Plugin<boolean> {
  return new Plugin<boolean>({
    key: panelKey,
    state: {
      init: () => false,
      apply: (tr, open, _old, state) =>
        selectedField(state) !== null &&
        ((tr.getMeta(panelKey) as boolean | undefined) ?? open),
    },
    props: {
      handleClickOn: openClicked,
      handleDoubleClickOn: openClicked,
      handleTripleClickOn: openClicked,
      handleDOMEvents: {
        // 목록 나누기보다 먼저 받아야 해서 키맵이 아니라 여기서 처리
        keydown: (view, event) => {
          const field = selectedField(view.state);
          if (event.key !== OPEN_KEY || !field) {
            return false;
          }
          event.preventDefault();
          openPanelAt(view, field.pos);
          return true;
        },
      },
    },
  });
}

/** 커서 자리에 칸을 넣고 바로 입력 창 열기 */
export function insertField(view: EditorView, kind: QaIncidentFieldKind): void {
  const node = view.state.schema.nodes[QA_INCIDENT_FIELD_NODE]?.create({
    kind,
    value: initialFieldValue(kind),
  });
  if (!node) {
    return;
  }
  const { from } = view.state.selection;
  view.dispatch(view.state.tr.replaceSelectionWith(node, false));
  openPanelAt(view, from);
}

/** 커서 자리에 팀원 칸과 빈칸을 넣고 이어서 쓰게 함 */
export function insertMention(
  view: EditorView,
  { userId, name }: { userId: string; name: string },
): void {
  const { schema, tr } = view.state;
  const node = schema.nodes[QA_INCIDENT_FIELD_NODE]?.create({
    kind: QaIncidentFieldKind.enum.person,
    value: userId,
    label: name,
  });
  if (node) {
    view.dispatch(tr.replaceSelectionWith(node, false).insertText(' '));
  }
}

/** 고른 칸의 값 쓰기, 입력 창은 그대로 둠 */
export function writeField(
  view: EditorView,
  { value, label = null }: { value: string; label?: string | null },
): void {
  const field = selectedField(view.state);
  if (!field) {
    return;
  }
  const attrs = field.node.attrs as QaIncidentFieldAttrs;
  if (attrs.value === value && (attrs.label ?? null) === label) {
    return;
  }
  view.dispatch(
    view.state.tr
      .setNodeAttribute(field.pos, 'value', value)
      .setNodeAttribute(field.pos, 'label', label),
  );
}

/** 입력 창을 닫고 커서를 칸 바로 뒤에 둠 */
export function closeField(view: EditorView): void {
  const field = selectedField(view.state);
  if (field) {
    const { tr } = view.state;
    view.dispatch(
      tr.setSelection(
        TextSelection.create(tr.doc, field.pos + field.node.nodeSize),
      ),
    );
  }
}

export function removeField(view: EditorView): void {
  if (selectedField(view.state)) {
    view.dispatch(view.state.tr.deleteSelection());
  }
}
