import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { resetBlockAtStart } from '@/editors/blocks/lib/block-backspace';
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

function run(state: EditorState) {
  let next = state;
  const handled = resetBlockAtStart(state, (tr) => {
    next = state.apply(tr);
  });
  return { handled, doc: next.doc };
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
