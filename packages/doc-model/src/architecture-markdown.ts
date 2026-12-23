import type { DocumentContent } from '@polaris/schema';
import { architectureOf } from './architecture-view.ts';
import { live } from './fixed-doc-items.ts';
import {
  labelled,
  oneLine,
  parts,
  type RenderSection,
} from './fixed-doc-markdown.ts';

const DESCRIPTION_TITLE = '설명';

/** 노드 하나가 절 하나(나가는 화살표 포함), 끝에 설명 글 */
export function architectureSections({
  items,
  markdown = '',
}: DocumentContent): RenderSection[] {
  const { nodes, arrows } = architectureOf(items);
  const alive = live(nodes);
  const names = new Map(alive.map(({ id, name }) => [id, name]));
  return [
    ...alive.map((node) => ({
      itemKey: node.id,
      name: node.name,
      repoAlias: node.repoAlias,
      lines: [
        parts(node.kind, labelled('repo', node.repoAlias)),
        oneLine(node.description),
        ...arrows
          .filter(({ from }) => from === node.id)
          .map(({ to, label }) => {
            const target = oneLine(names.get(to) ?? '');
            return `→ ${parts(target, label)}`;
          }),
      ],
    })),
    { itemKey: null, name: DESCRIPTION_TITLE, lines: [markdown.trim()] },
  ];
}
