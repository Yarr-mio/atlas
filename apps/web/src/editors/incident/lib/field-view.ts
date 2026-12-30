import { QaIncidentFieldKind, qaIncidentFieldText } from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import type { NodeView } from 'prosemirror-view';
import {
  FIELD_EMPTY_LABEL,
  fieldTone,
} from '@/editors/incident/lib/field-tone';
import { fieldAttrsOf } from '@/editors/incident/lib/incident-schema';
import { webLinkAttrs } from '@/editors/incident/lib/web-link-plugin';
import { httpHref } from '@/shared/http-href';
import { initialOf } from '@/ui/Avatar';

export const FIELD_CLASS = 'incident-field';
const TONE_ATTR = 'data-tone';
/** 고른 사람의 아바타 글자, 있으면 멘션 태그 모양 */
const INITIAL_ATTR = 'data-initial';
const ROLE = 'role';
const BUTTON = 'button';
const LABEL = 'aria-label';

/** 입력 창을 여는 이름표와 새 탭으로 여는 주소 */
function linkParts(input: {
  name: string;
  label: string;
  text: string;
  href: string;
}) {
  const edit = document.createElement('span');
  edit.className = 'incident-field-edit';
  edit.textContent = input.name;
  edit.setAttribute(ROLE, BUTTON);
  edit.setAttribute(LABEL, input.label);
  const link = document.createElement('a');
  for (const [key, value] of Object.entries(webLinkAttrs(input.href))) {
    link.setAttribute(key, value);
  }
  link.textContent = input.text;
  return [edit, link];
}

/** 본문 글 사이의 칸 하나, 값은 노드 속성이고 입력은 FieldPanel이 받음 */
export class FieldView implements NodeView {
  readonly dom: HTMLElement;
  private node: Node;

  constructor(node: Node) {
    this.node = node;
    this.dom = document.createElement('span');
    this.dom.className = FIELD_CLASS;
    this.render();
  }

  update(node: Node): boolean {
    if (node.type !== this.node.type) {
      return false;
    }
    this.node = node;
    this.render();
    return true;
  }

  ignoreMutation(): boolean {
    return true;
  }

  private render(): void {
    const attrs = fieldAttrsOf(this.node);
    const name = FIELD_EMPTY_LABEL[attrs.kind];
    const text = qaIncidentFieldText(attrs);
    const label = `${name} 칸 ${text || '미입력'}`;
    const href =
      attrs.kind === QaIncidentFieldKind.enum.url ? httpHref(text) : null;
    if (href === null) {
      this.dom.textContent = text || name;
      this.dom.setAttribute(ROLE, BUTTON);
      this.dom.setAttribute(LABEL, label);
    } else {
      this.dom.replaceChildren(...linkParts({ name, label, text, href }));
      this.dom.removeAttribute(ROLE);
      this.dom.removeAttribute(LABEL);
    }
    this.dom.setAttribute(TONE_ATTR, fieldTone(attrs));
    if (attrs.kind === QaIncidentFieldKind.enum.person && text !== '') {
      this.dom.setAttribute(INITIAL_ATTR, initialOf(text));
    } else {
      this.dom.removeAttribute(INITIAL_ATTR);
    }
  }
}
