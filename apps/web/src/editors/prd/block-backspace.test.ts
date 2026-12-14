import { EditorState, TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { resetBlockAtStart } from '@/editors/prd/block-backspace';
import { prdNodes, prdSchema } from '@/editors/prd/prd-schema';

const TEXT = '항목';

function stateAt(doc: ReturnType<typeof prdNodes.doc.create>, pos: number) {
  return EditorState.create({
    schema: prdSchema,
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

const paragraph = () => prdNodes.paragraph.create(null, prdSchema.text(TEXT));
/** 글 블록 맨 앞 위치: 감싼 깊이만큼 연 태그 수 */
const START = { top: 1, wrapped: 2, listed: 3 } as const;

describe('블록 맨 앞 Backspace (PRD+6)', () => {
  it('제목 · 코드 블록은 문단이 된다', () => {
    for (const block of [
      prdNodes.heading.create({ level: 2 }, prdSchema.text(TEXT)),
      prdNodes.code_block.create(null, prdSchema.text(TEXT)),
    ]) {
      const { handled, doc } = run(
        stateAt(prdNodes.doc.create(null, block), START.top),
      );
      expect(handled).toBe(true);
      expect(doc.firstChild?.type).toBe(prdNodes.paragraph);
      expect(doc.textContent).toBe(TEXT);
    }
  });

  it('목록 항목 · 인용은 꺼낸다', () => {
    const list = prdNodes.doc.create(
      null,
      prdNodes.bullet_list.create(
        null,
        prdNodes.list_item.create(null, paragraph()),
      ),
    );
    expect(run(stateAt(list, START.listed)).doc.firstChild?.type).toBe(
      prdNodes.paragraph,
    );
    const quote = prdNodes.doc.create(
      null,
      prdNodes.blockquote.create(null, paragraph()),
    );
    expect(run(stateAt(quote, START.wrapped)).doc.firstChild?.type).toBe(
      prdNodes.paragraph,
    );
  });

  it('문단 · 맨 앞이 아니면 넘긴다', () => {
    const doc = prdNodes.doc.create(null, paragraph());
    expect(run(stateAt(doc, START.top)).handled).toBe(false);
    const heading = prdNodes.doc.create(
      null,
      prdNodes.heading.create(null, prdSchema.text(TEXT)),
    );
    expect(run(stateAt(heading, START.wrapped)).handled).toBe(false);
  });
});
