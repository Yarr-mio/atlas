import {
  mentionPlainText,
  QA_TC_MENTION_CLIPBOARD,
  storedSelection,
  type QaTcMentionMember,
  type QaTcMentionView,
} from '@/features/qa/lib/qa-tc-mention';
import { readMentionClipboard } from '@/features/qa/lib/qa-tc-mention-clipboard';
import { toTsv } from '@/features/qa/lib/qa-tc-tsv';

type Field = HTMLInputElement | HTMLTextAreaElement;

export function selectionOf(field: Field): { start: number; end: number } {
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  return { start, end };
}

/** 입력 중 복사, 일반 텍스트는 표시 이름, 전용 형식은 저장 표기 */
interface ClipboardLike {
  clipboardData: DataTransfer | null;
  preventDefault: () => void;
}

export function copyMentionSelection(
  event: ClipboardLike,
  field: Field,
  input: { view: QaTcMentionView; stored: string },
  members: readonly QaTcMentionMember[],
) {
  const range = selectionOf(field);
  const whole = range.start === range.end;
  const stored = whole
    ? input.stored
    : storedSelection(input.view, range.start, range.end);
  const plain = mentionPlainText(stored, members);
  event.preventDefault();
  event.clipboardData?.setData('text/plain', plain);
  event.clipboardData?.setData(
    QA_TC_MENTION_CLIPBOARD,
    JSON.stringify({ plain, cells: [[stored]] }),
  );
}

/** 입력 중 붙여넣을 저장 표기 */
export function pastedMentionValue(
  event: ClipboardLike,
  mention: boolean,
  members: readonly QaTcMentionMember[],
): string | null {
  const plain = event.clipboardData?.getData('text/plain') ?? '';
  const custom = readMentionClipboard(
    event.clipboardData?.getData(QA_TC_MENTION_CLIPBOARD) ?? '',
    plain,
  );
  if (custom) {
    const stored = toTsv(custom);
    return mention ? stored : mentionPlainText(stored, members);
  }
  if (!mention) {
    const converted = mentionPlainText(plain, members);
    return converted === plain ? null : converted;
  }
  return plain;
}
