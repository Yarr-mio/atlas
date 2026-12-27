import type { QaIncidentTimeFormat } from '@polaris/schema';
import { afterDigits, digitsOf, fillDigits } from '@/shared/digit-mask';

const DATE_TIME = '0000-00-00 00:00';
const PERIOD = `${DATE_TIME} ~ 00:00`;
const DATE_TIME_DIGITS = digitsOf(DATE_TIME).length;
const PERIOD_DIGITS = digitsOf(PERIOD).length;
const DATE_DIGITS = 8;
const CLOCK = 2;
const HOUR_MINUTES = 60;
const DAY_HOURS = 24;
const DAY_MINUTES = DAY_HOURS * HOUR_MINUTES;
const TOTAL_START = '(';
/** 일시와 그 뒤 글 사이 */
const TAIL_GAP = ' / ';
const TAIL_LEAD = /^[\s/]+/;
const TIME_CHAR = /[\d\-:\s]/;
const DANGLING_GAP = /\s*\/\s*$/;

export interface TypedText {
  readonly text: string;
  readonly caret: number;
}

/** 형식에 맞춘 앞부분의 숫자와 그 뒤 글 */
interface Parts {
  readonly digits: string;
  readonly tail: string;
}

/** HHMM을 분으로, 없는 시각이면 null */
function minutesOf(clock: string): number | null {
  const hours = Number(clock.slice(0, CLOCK));
  const minutes = Number(clock.slice(CLOCK));
  return hours < DAY_HOURS && minutes < HOUR_MINUTES
    ? hours * HOUR_MINUTES + minutes
    : null;
}

/** 시작과 복구 시각이 모두 있으면 총 시간, 복구가 더 이르면 다음 날로 봄 */
function totalText(digits: string): string {
  if (digits.length < PERIOD_DIGITS) {
    return '';
  }
  const start = minutesOf(digits.slice(DATE_DIGITS, DATE_TIME_DIGITS));
  const end = minutesOf(digits.slice(DATE_TIME_DIGITS));
  return start === null || end === null
    ? ''
    : ` (총 ${(end - start + DAY_MINUTES) % DAY_MINUTES}분)`;
}

function periodParts(text: string): Parts {
  const [body = ''] = text.split(TOTAL_START);
  return { digits: digitsOf(body).slice(0, PERIOD_DIGITS), tail: '' };
}

function dateTimeParts(text: string): Parts {
  let end = 0;
  let count = 0;
  while (
    end < text.length &&
    count < DATE_TIME_DIGITS &&
    TIME_CHAR.test(text[end] ?? '')
  ) {
    count += digitsOf(text[end] ?? '').length;
    end += 1;
  }
  return {
    digits: digitsOf(text.slice(0, end)),
    tail: text.slice(end).replace(TAIL_LEAD, ''),
  };
}

function joined({ digits, tail }: Parts): string {
  const head = fillDigits(digits, DATE_TIME);
  if (digits.length === DATE_TIME_DIGITS) {
    return head + TAIL_GAP + tail;
  }
  return head && tail ? head + TAIL_GAP + tail : head + tail;
}

const FORMAT: Readonly<
  Record<
    QaIncidentTimeFormat,
    { parts: (text: string) => Parts; write: (parts: Parts) => string }
  >
> = {
  period: {
    parts: periodParts,
    write: ({ digits }) => fillDigits(digits, PERIOD) + totalText(digits),
  },
  datetime: { parts: dateTimeParts, write: joined },
};

/** 구분 글자만 지웠으면 바로 앞 숫자를 대신 지움, 지워도 다시 채워져 멈추는 것을 막음 */
function withoutDigit(
  digits: string,
  caretDigits: number,
): { digits: string; caretDigits: number } {
  const at = Math.max(caretDigits - 1, 0);
  return {
    digits: digits.slice(0, at) + digits.slice(at + 1),
    caretDigits: at,
  };
}

/** 친 글을 형식에 맞추고 커서 자리를 정함 */
export function formatIncidentTime(
  format: QaIncidentTimeFormat,
  previous: string,
  { text, caret }: TypedText,
): TypedText {
  const { parts, write } = FORMAT[format];
  const before = parts(previous);
  const typed = parts(text);
  let { digits } = typed;
  let caretDigits = Math.min(
    parts(text.slice(0, caret)).digits.length,
    digits.length,
  );
  const separatorDeleted =
    text.length < previous.length &&
    digits !== '' &&
    before.digits === digits &&
    before.tail === typed.tail;
  if (separatorDeleted) {
    ({ digits, caretDigits } = withoutDigit(digits, caretDigits));
  }
  const next = write({ digits, tail: typed.tail });
  const inTail = typed.tail !== '' && caret > text.length - typed.tail.length;
  if (inTail) {
    return { text: next, caret: next.length - (text.length - caret) };
  }
  return {
    text: next,
    caret:
      caretDigits === digits.length && typed.tail === ''
        ? next.length
        : afterDigits(next, caretDigits),
  };
}

/** 뒤에 글을 쓰지 않은 일시의 끝 구분 글자 제거, 읽기 화면과 내보내기용 */
export function withoutDanglingGap(text: string): string {
  return text.replace(DANGLING_GAP, '');
}
