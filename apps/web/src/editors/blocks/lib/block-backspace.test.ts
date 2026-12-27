import { type Command, EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import {
  joinAfterWrapper,
  resetBlockAtStart,
} from '@/editors/blocks/lib/block-backspace';
import { blockSchema } from '@/editors/blocks/lib/block-schema';

const nodes = blockSchema.nodes;
const TEXT = '항목';

function stateAt(doc: ReturnType<typeof nodes.doc.create>, pos: number) {
  return EditorState.create({
    schema: blockSchema,
    doc,
    selection: TextSelection.create(doc, pos),
  });
}

function run(state: EditorState, command: Command = resetBlockAtStart) {
  let next = state;
  const handled = command(state, (tr) => {
    next = state.apply(tr);
  });
  return { handled, doc: next.doc, selection: next.selection };
}

const paragraph = () => nodes.paragraph.create(null, blockSchema.text(TEXT));
/** 글 블록 맨 앞 위치: 감싼 깊이만큼 연 태그 수 */
const START = { top: 1, wrapped: 2, listed: 3 } as const;

describe('블록 맨 앞 Backspace (PRD+6)', () => {
  it('제목 · 코드 블록은 문단이 된다', () => {
    for (const block of [
      nodes.heading.create({ level: 2 }, blockSchema.text(TEXT)),
      nodes.code_block.create(null, blockSchema.text(TEXT)),
    ]) {
      const { handled, doc } = run(
        stateAt(nodes.doc.create(null, block), START.top),
      );
      expect(handled).toBe(true);
      expect(doc.firstChild?.type).toBe(nodes.paragraph);
      expect(doc.textContent).toBe(TEXT);
    }
  });

  it('목록 항목 · 인용은 꺼낸다', () => {
    const list = nodes.doc.create(
      null,
      nodes.bullet_list.create(null, nodes.list_item.create(null, paragraph())),
    );
    expect(run(stateAt(list, START.listed)).doc.firstChild?.type).toBe(
      nodes.paragraph,
    );
    const quote = nodes.doc.create(
      null,
      nodes.blockquote.create(null, paragraph()),
    );
    expect(run(stateAt(quote, START.wrapped)).doc.firstChild?.type).toBe(
      nodes.paragraph,
    );
  });

  it('문단 · 맨 앞이 아니면 넘긴다', () => {
    const doc = nodes.doc.create(null, paragraph());
    expect(run(stateAt(doc, START.top)).handled).toBe(false);
    const heading = nodes.doc.create(
      null,
      nodes.heading.create(null, blockSchema.text(TEXT)),
    );
    expect(run(stateAt(heading, START.wrapped)).handled).toBe(false);
  });
});

describe('목록이나 인용 바로 뒤 문단의 맨 앞 Backspace', () => {
  const list = (type: 'bullet_list' | 'ordered_list') =>
    nodes[type].create(null, nodes.list_item.create(null, paragraph()));

  /** 첫 블록 바로 뒤 문단 맨 앞에서 실행 */
  function runAfterFirst(...blocks: Parameters<typeof nodes.doc.create>[1][]) {
    const doc = nodes.doc.create(null, blocks.flat() as never);
    const start = (doc.firstChild?.nodeSize ?? 0) + 1;
    return run(stateAt(doc, start), joinAfterWrapper);
  }

  it.each([
    ['글머리 목록', list('bullet_list')],
    ['번호 목록', list('ordered_list')],
    ['인용', nodes.blockquote.create(null, paragraph())],
  ])('%s 뒤 빈 문단은 사라지고 커서가 앞 글 끝으로 간다', (_, before) => {
    const { handled, doc, selection } = runAfterFirst(
      before,
      nodes.paragraph.create(),
    );
    expect(handled).toBe(true);
    expect(doc.toJSON()).toEqual(nodes.doc.create(null, before).toJSON());
    expect(selection.$from.parent.textContent).toBe(TEXT);
    expect(selection.$from.parentOffset).toBe(TEXT.length);
  });

  it('글이 있는 문단은 앞 항목 끝에 붙는다', () => {
    const { doc, selection } = runAfterFirst(list('bullet_list'), paragraph());
    expect(doc.childCount).toBe(1);
    expect(doc.textContent).toBe(TEXT + TEXT);
    expect(selection.$from.parentOffset).toBe(TEXT.length);
  });

  it('사이 문단이 없어지면 같은 종류의 앞뒤 목록만 하나로 잇는다', () => {
    const same = runAfterFirst(
      list('ordered_list'),
      nodes.paragraph.create(),
      list('ordered_list'),
    );
    expect(same.doc.childCount).toBe(1);
    expect(same.doc.firstChild?.childCount).toBe(2);
    const other = runAfterFirst(
      list('ordered_list'),
      nodes.paragraph.create(),
      list('bullet_list'),
    );
    expect(other.doc.childCount).toBe(2);
  });

  it('목록이 글이 아닌 블록으로 끝나도 목록 항목을 새로 만들지 않는다', () => {
    const rule = nodes.bullet_list.create(
      null,
      nodes.list_item.create(null, [
        paragraph(),
        nodes.horizontal_rule.create(),
      ]),
    );
    const { handled, doc } = runAfterFirst(rule, nodes.paragraph.create());
    expect(handled).toBe(true);
    expect(doc.toJSON()).toEqual(nodes.doc.create(null, rule).toJSON());
  });

  it('앞이 문단이면 넘긴다', () => {
    expect(runAfterFirst(paragraph(), paragraph()).handled).toBe(false);
  });
});
