import {
  screenDescendants,
  selectScreenAnchorKinds,
  selectScreenNodes,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import { AnchorKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { type ScreenSource, screenLabel } from '@/editors/links';

export type ScreenParts = Omit<ScreenSource, 'documentId'>;

/**
 * 화면 설계에서 연결할 화면 · 요소(IA-2 · IA-4 · FL-8): 최상위 프레임마다 화면 하나(레이어 순서), 그 안 이름 붙인
 * 요소(투영 anchor와 같은 판정). 지운 항목의 종류도 함께
 */
export function selectScreenParts(doc: Y.Doc): ScreenParts {
  const nodes = selectScreenNodes(doc);
  const kinds = selectScreenAnchorKinds(doc);
  const isElement = (id: string) =>
    kinds.get(id) === AnchorKind.enum.screen_element;
  const screens = selectStoryboardFrames(nodes).map((frame) => {
    const inside = screenDescendants(nodes, frame.id);
    return {
      id: frame.id,
      name: frame.name,
      label: screenLabel(frame.screenId, frame.name),
      elements: nodes
        .filter((node) => inside.has(node.id) && isElement(node.id))
        .map((node) => ({ id: node.id, label: node.name })),
    };
  });
  return { screens, kinds };
}
