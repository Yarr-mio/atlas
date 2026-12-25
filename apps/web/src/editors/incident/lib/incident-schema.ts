import {
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_PLACEHOLDER,
  QaIncidentFieldAttrs,
  qaIncidentFieldText,
} from '@polaris/schema';
import type { DOMOutputSpec, Node, NodeSpec } from 'prosemirror-model';
import { blockSchema, createBlockSchema } from '@/editors/blocks';
import { prdOnlyNodes } from '@/editors/prd';

const FIELD_ATTR = 'data-qa-field';

/** 노드 속성을 칸 값으로 읽음 */
export function fieldAttrsOf(node: Node): QaIncidentFieldAttrs {
  return node.attrs as QaIncidentFieldAttrs;
}

/** 복사한 칸의 속성 읽기, 모양이 맞지 않으면 칸으로 받지 않음 */
function parseField(dom: HTMLElement): QaIncidentFieldAttrs | false {
  try {
    const parsed = QaIncidentFieldAttrs.safeParse(
      JSON.parse(dom.getAttribute(FIELD_ATTR) ?? ''),
    );
    return parsed.success ? parsed.data : false;
  } catch {
    return false;
  }
}

const fieldNode: NodeSpec = {
  attrs: { kind: {}, value: { default: '' }, label: { default: null } },
  inline: true,
  group: 'inline',
  atom: true,
  selectable: true,
  leafText: (node) => qaIncidentFieldText(fieldAttrsOf(node)),
  parseDOM: [{ tag: `span[${FIELD_ATTR}]`, getAttrs: parseField }],
  // 화면은 FieldView가 그림, 이 모양은 복사와 붙여넣기용
  toDOM: (node): DOMOutputSpec => {
    const { kind, value, label } = fieldAttrsOf(node);
    return [
      'span',
      {
        [FIELD_ATTR]: JSON.stringify({
          kind,
          value,
          label: label ?? undefined,
        }),
      },
      qaIncidentFieldText(fieldAttrsOf(node)),
    ];
  },
};

/** PRD 블록에 칸과 템플릿 안내 속성을 더한 스키마 */
export const incidentSchema = createBlockSchema({
  ...prdOnlyNodes,
  paragraph: {
    ...blockSchema.nodes.paragraph.spec,
    attrs: { [QA_INCIDENT_PLACEHOLDER]: { default: null } },
  },
  [QA_INCIDENT_FIELD_NODE]: fieldNode,
});
