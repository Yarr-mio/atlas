import { ChangeSet, Text } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import {
  joined,
  moved,
  scanned,
  type SecretSpan,
} from '@/editors/secret-warning/lib/text-spans';

const PASSWORD = 'hunter42';
const LINE = `DB_PASSWORD=${PASSWORD}`;
const at = LINE.indexOf(PASSWORD);
const SPAN: SecretSpan = {
  id: 'a',
  text: PASSWORD,
  from: at,
  to: LINE.length,
};
const textOf = (...lines: string[]) => Text.of(lines);

describe('joined', () => {
  it('겹치거나 붙은 부분을 하나로 합친다', () => {
    expect(
      joined([
        { from: 6, to: 9 },
        { from: 0, to: 2 },
        { from: 2, to: 5 },
        { from: 7, to: 8 },
      ]),
    ).toEqual([
      { from: 0, to: 5 },
      { from: 6, to: 9 },
    ]);
  });
});

describe('moved', () => {
  const change = (from: number, to: number, insert = '') =>
    ChangeSet.of({ from, to, insert }, LINE.length);

  it('앞에 쓴 만큼 밀리고, 안에 쓴 만큼 늘어난다', () => {
    expect(moved(SPAN, change(0, 0, '# '))).toEqual([
      { ...SPAN, from: at + 2, to: SPAN.to + 2 },
    ]);
    expect(moved(SPAN, change(at + 1, at + 1, 'xx'))).toEqual([
      { ...SPAN, to: SPAN.to + 2 },
    ]);
  });

  it('지우거나 통째로 바꾸면 없어진다', () => {
    expect(moved(SPAN, change(at, SPAN.to))).toEqual([]);
    expect(moved(SPAN, change(at, SPAN.to, 'other'))).toEqual([]);
  });
});

describe('scanned', () => {
  it('넣은 곳에 걸친 비밀만 찾고, 같은 줄에 전부터 있던 것은 두지 않는다', () => {
    const doc = textOf(`${LINE} API_TOKEN=before1`, 'JWT_SECRET=other2');
    const [found, ...rest] = scanned(doc, {
      pending: [{ from: at, to: SPAN.to }],
      found: [],
    });
    expect(found).toMatchObject({ from: at, to: SPAN.to, text: PASSWORD });
    expect(rest).toEqual([]);
  });

  it('고쳐 쓴 비밀은 id를 이어받고, 보지 않은 비밀은 그대로 둔다', () => {
    const other = { id: 'b', text: 'other2', from: 100, to: 106 };
    const next = scanned(textOf(`${LINE}x`, ' '.repeat(200)), {
      pending: [{ from: at, to: SPAN.to + 1 }],
      found: [{ ...SPAN, to: SPAN.to + 1 }, other],
    });
    expect(next).toEqual([
      { ...SPAN, text: `${PASSWORD}x`, to: SPAN.to + 1 },
      other,
    ]);
  });

  it('고친 뒤 비밀로 보이지 않으면 없어진다', () => {
    const next = scanned(textOf('DB_PASSWORD=changeme'), {
      pending: [{ from: at, to: at + 8 }],
      found: [SPAN],
    });
    expect(next).toEqual([]);
  });
});
