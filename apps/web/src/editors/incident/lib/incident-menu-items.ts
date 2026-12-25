import { QaIncidentFieldKind } from '@polaris/schema';
import type { EditorView } from 'prosemirror-view';
import { BlockId, type BlockMenuItem } from '@/editors/blocks';
import type { IncidentMember } from '@/editors/incident/hooks/incident-editor-context';
import {
  insertField,
  insertMention,
} from '@/editors/incident/lib/field-panel-plugin';
import { prdMenuItems } from '@/editors/prd';

/** TC 칸 메뉴와 같은 묶음 이름 */
const TEXT_GROUP = '텍스트';
const FIELD_GROUP = '칸 종류';

const FIELD_ITEMS: Readonly<
  Record<QaIncidentFieldKind, { label: string; keywords: string }>
> = {
  status: { label: 'Status', keywords: '상태' },
  select: { label: 'Select', keywords: '선택' },
  person: { label: 'Person', keywords: '사람 담당자' },
  date: { label: 'Date', keywords: '날짜' },
  url: { label: 'URL', keywords: '주소 링크' },
};

/** 글을 바꾸는 PRD 메뉴 항목과 칸 종류, 일반 글인 텍스트는 그냥 쓰면 되어 제외 */
export function incidentMenuItems(
  pickImage: (view: EditorView) => void,
): BlockMenuItem[] {
  return [
    ...prdMenuItems(pickImage)
      .filter(({ id }) => id !== BlockId.Text)
      .map((item) => ({ ...item, group: TEXT_GROUP })),
    ...QaIncidentFieldKind.options.map((kind) => ({
      id: kind,
      group: FIELD_GROUP,
      ...FIELD_ITEMS[kind],
      run: (view: EditorView) => insertField(view, kind),
    })),
  ];
}

/** `@`로 고를 팀원, 이름과 메일로 찾음 */
export function incidentMentionItems(
  members: readonly IncidentMember[],
): BlockMenuItem[] {
  return members.map((member) => ({
    id: member.userId,
    label: member.name,
    keywords: member.email,
    person: true,
    run: (view: EditorView) => insertMention(view, member),
  }));
}
