import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules';
import { type Plugin, TextSelection } from 'prosemirror-state';
import { prdNodes } from '@/editors/prd/prd-schema';

/** `---` 뒤 공백 → 구분선. `---`만 있는 문단을 구분선과 빈 문단으로 바꾼다 */
const horizontalRule = new InputRule(/^---\s$/, (state, _match, start, end) => {
  const $start = state.doc.resolve(start);
  const paragraph = $start.parent;
  if (
    paragraph.type !== prdNodes.paragraph ||
    paragraph.content.size !== end - start
  ) {
    return null;
  }
  const before = $start.before();
  const tr = state.tr.replaceWith(before, $start.after(), [
    prdNodes.horizontal_rule.create(),
    prdNodes.paragraph.create(),
  ]);
  const afterRule = before + prdNodes.horizontal_rule.create().nodeSize + 1;
  return tr.setSelection(TextSelection.create(tr.doc, afterRule));
});

/** Markdown 단축(PRD-7): `#`~`####` · `-` · `1.` · `>` · ``` · `---` 뒤 공백 */
export function markdownShortcuts(): Plugin {
  return inputRules({
    rules: [
      textblockTypeInputRule(/^(#{1,4})\s$/, prdNodes.heading, (match) => ({
        level: match[1]?.length ?? 1,
      })),
      wrappingInputRule(/^\s*[-*]\s$/, prdNodes.bullet_list),
      wrappingInputRule(/^\d+\.\s$/, prdNodes.ordered_list),
      wrappingInputRule(/^\s*>\s$/, prdNodes.blockquote),
      textblockTypeInputRule(/^```\s$/, prdNodes.code_block),
      horizontalRule,
    ],
  });
}
