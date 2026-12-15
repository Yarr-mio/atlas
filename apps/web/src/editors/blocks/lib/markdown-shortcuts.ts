import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules';
import type { Schema } from 'prosemirror-model';
import { type Plugin, TextSelection } from 'prosemirror-state';
import { blockNodesOf } from '@/editors/blocks/lib/block-schema';

/** `---` 뒤 공백 → 구분선. `---`만 있는 문단을 구분선과 빈 문단으로 바꾼다 */
const horizontalRule = new InputRule(/^---\s$/, (state, _match, start, end) => {
  const nodes = blockNodesOf(state.schema);
  const $start = state.doc.resolve(start);
  const paragraph = $start.parent;
  if (
    paragraph.type !== nodes.paragraph ||
    paragraph.content.size !== end - start
  ) {
    return null;
  }
  const before = $start.before();
  const tr = state.tr.replaceWith(before, $start.after(), [
    nodes.horizontal_rule.create(),
    nodes.paragraph.create(),
  ]);
  const afterRule = before + nodes.horizontal_rule.create().nodeSize + 1;
  return tr.setSelection(TextSelection.create(tr.doc, afterRule));
});

/** Markdown 단축(PRD-7): `#`~`####` · `-` · `1.` · `>` · ``` · `---` 뒤 공백 */
export function markdownShortcuts(schema: Schema): Plugin {
  const nodes = blockNodesOf(schema);
  return inputRules({
    rules: [
      textblockTypeInputRule(/^(#{1,4})\s$/, nodes.heading, (match) => ({
        level: match[1]?.length ?? 1,
      })),
      wrappingInputRule(/^\s*[-*]\s$/, nodes.bullet_list),
      wrappingInputRule(/^\d+\.\s$/, nodes.ordered_list),
      wrappingInputRule(/^\s*>\s$/, nodes.blockquote),
      textblockTypeInputRule(/^```\s$/, nodes.code_block),
      horizontalRule,
    ],
  });
}
