import { markdownTextOf, selectMarkdown } from '@polaris/doc-model';
import type { DocumentInverseOp } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  applyMarkdownEdit,
  type MarkdownEditOp,
} from '@/modules/dev-doc/markdown-edit.ts';
import { markdownInverseChange } from '@/modules/dev-doc/markdown-inverse.ts';
import {
  editableMarkdown,
  writeEditedMarkdown,
  writeMarkdownChange,
} from '@/modules/dev-doc/markdown-section-range.ts';

const TYPED = '★';
const FAST_ENOUGH_MS = 1_000;

type Write = (doc: Y.Doc, markdown: string) => void;

const edit =
  (op: MarkdownEditOp): Write =>
  (doc, markdown) =>
    writeMarkdownChange(doc, applyMarkdownEdit(markdown, op).change);

const revert =
  (op: Extract<DocumentInverseOp, { kind: 'markdown_replace' }>): Write =>
  (doc, markdown) =>
    writeMarkdownChange(doc, markdownInverseChange(markdown, op));

/** 사람이 needle 바로 뒤에 글자를 치는 동안 서버가 같은 본문을 고친 결과 */
function typeWhile(markdown: string, needle: string, write: Write): string {
  const server = new Y.Doc();
  markdownTextOf(server).insert(0, markdown);
  const human = new Y.Doc();
  Y.applyUpdate(human, Y.encodeStateAsUpdate(server));
  markdownTextOf(human).insert(markdown.indexOf(needle) + needle.length, TYPED);
  write(server, markdown);
  Y.applyUpdate(server, Y.encodeStateAsUpdate(human));
  return selectMarkdown(server);
}

const NEW_A = { sectionTitle: 'A', content: 'new' };
const B_ENDS_WITH_SPACE = '## A\nalpha\n\n## B\nbravo \n\n## C\ncharlie\n';
const ENDS_WITH_BLANK_LINE = '## A\nalpha\n\n## B\nbravo\n\n';
const LOOSE = '머리말 \n\n\n## A\nalpha\n\n## B\nbravo  \n\n\n';

describe('절 수정은 다른 절의 글자를 건드리지 않는다 (#439)', () => {
  it.each([
    ['끝 공백이 있는 절', B_ENDS_WITH_SPACE],
    ['빈 줄로 끝나는 문서', ENDS_WITH_BLANK_LINE],
    ['앞뒤에 빈 줄이 많은 문서', LOOSE],
  ])('%s: 다른 절에 치던 글자가 제자리에 남는다', (_name, markdown) => {
    const next = markdown.replace('alpha', 'new');
    const typedInB = next.replace('bra', `bra${TYPED}`);
    expect(
      typeWhile(markdown, 'bra', edit({ op: 'replace_section', ...NEW_A })),
    ).toBe(typedInB);
    expect(
      typeWhile(
        markdown,
        'bra',
        edit({
          op: 'str_replace',
          sectionTitle: 'A',
          oldStr: 'alpha',
          newStr: 'new',
        }),
      ),
    ).toBe(typedInB);
    expect(
      typeWhile(
        markdown,
        'bra',
        edit({ op: 'append_section', appendToExisting: true, ...NEW_A }),
      ),
    ).toBe(typedInB.replace('new', 'alpha\nnew'));
  });

  it('절을 지우거나 더해도 남은 절의 공백은 그대로다', () => {
    expect(
      typeWhile(
        LOOSE,
        'bra',
        edit({ op: 'delete_section', sectionTitle: 'A' }),
      ),
    ).toBe('머리말 \n\n\n## B\nbra★vo  \n\n\n');
    expect(
      typeWhile(
        LOOSE,
        'bra',
        edit({ op: 'append_section', sectionTitle: 'C', content: 'charlie' }),
      ),
    ).toBe('머리말 \n\n\n## A\nalpha\n\n## B\nbra★vo  \n\n\n## C\ncharlie\n');
  });

  it('제목과 앞부분이 같은 절을 지워도 남는 절에 치던 글자를 옮기지 않는다', () => {
    const twins = '## T\nsame one\n\n## T\nsame two\n';
    const second = twins.lastIndexOf('## T');
    const server = new Y.Doc();
    const text = markdownTextOf(server);
    text.insert(0, twins);
    const cursor = Y.createRelativePositionFromTypeIndex(text, second + 6);
    edit({ op: 'delete_section', sectionTitle: 'T', sectionIndex: 0 })(
      server,
      twins,
    );
    expect(selectMarkdown(server)).toBe('## T\nsame two\n');
    expect(
      Y.createAbsolutePositionFromRelativePosition(cursor, server)?.index,
    ).toBe(6);
  });

  it('되돌리기도 다른 절의 글자를 건드리지 않는다', () => {
    const ops: MarkdownEditOp[] = [
      { op: 'replace_section', ...NEW_A },
      { op: 'delete_section', sectionTitle: 'A' },
      { op: 'str_replace', sectionTitle: 'A', oldStr: 'alpha', newStr: '' },
      { op: 'append_section', appendToExisting: true, ...NEW_A },
    ];
    for (const op of ops) {
      const { nextMarkdown, inverseOp } = applyMarkdownEdit(
        B_ENDS_WITH_SPACE,
        op,
      );
      expect(typeWhile(nextMarkdown, 'bra', revert(inverseOp))).toBe(
        B_ENDS_WITH_SPACE.replace('bra', `bra${TYPED}`),
      );
    }
    const added = applyMarkdownEdit(B_ENDS_WITH_SPACE, {
      op: 'append_section',
      sectionTitle: 'D',
      content: 'delta',
    });
    expect(typeWhile(added.nextMarkdown, 'bra', revert(added.inverseOp))).toBe(
      B_ENDS_WITH_SPACE.replace('bra', `bra${TYPED}`),
    );
  });

  it('CRLF 문서에서도 대상 절만 고친다', () => {
    const crlf = '\r\n## A\r\nalpha\r\nx\r\n\r\n## B\r\nbravo \r\n';
    expect(
      typeWhile(crlf, 'bra', edit({ op: 'replace_section', ...NEW_A })),
    ).toBe('\r\n## A\nnew\r\n\r\n## B\r\nbra★vo \r\n');
    expect(
      applyMarkdownEdit(crlf, {
        op: 'str_replace',
        sectionTitle: 'A',
        oldStr: 'alpha\nx',
        newStr: 'y',
      }).nextMarkdown,
    ).toBe('\r\n## A\ny\n\r\n## B\r\nbravo \r\n');
  });

  it('앞쪽 절반이 같은 이모지로 바꿔도 글자가 깨지지 않는다', () => {
    const doc = new Y.Doc();
    markdownTextOf(doc).insert(0, '## A\n😀 끝\n');
    edit({ op: 'str_replace', oldStr: '😀', newStr: '😁' })(
      doc,
      '## A\n😀 끝\n',
    );
    const copy = new Y.Doc();
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
    expect(selectMarkdown(copy)).toBe('## A\n😁 끝\n');
  });
});

describe('NUL이 든 문서 (#457)', () => {
  it('NUL만 지우고, 다른 절에 치던 글자는 제자리에 남는다', () => {
    const raw = '\0## A\nal\0\0pha\n\n## B\nbra\0vo\0';
    const typed = typeWhile(raw, 'bra', (doc) => {
      const markdown = editableMarkdown(doc);
      expect(markdown).toBe('## A\nalpha\n\n## B\nbravo');
      const op = { op: 'replace_section', ...NEW_A } as const;
      const { change } = applyMarkdownEdit(markdown, op);
      writeEditedMarkdown(doc, change);
    });
    expect(typed).toBe(`## A\nnew\n\n## B\nbra${TYPED}vo`);
  });

  it('글이 아닌 것이 섞여 있어도 뒤의 이모지를 깨지 않는다', () => {
    const doc = new Y.Doc();
    const text = markdownTextOf(doc);
    text.insert(0, 'a\0b😀');
    text.insertEmbed(0, {});
    writeEditedMarkdown(doc, { start: 0, end: 0, text: '' });
    expect(selectMarkdown(doc)).toContain('😀');
  });

  it('NUL이 아주 많아도 바로 지운다', () => {
    const doc = new Y.Doc();
    markdownTextOf(doc).insert(0, `## A\n${'a\0'.repeat(20_000)}`);
    const start = performance.now();
    writeEditedMarkdown(doc, { start: 0, end: 0, text: '' });
    expect(performance.now() - start).toBeLessThan(FAST_ENOUGH_MS);
    expect(selectMarkdown(doc)).toBe(`## A\n${'a'.repeat(20_000)}`);
  });
});
