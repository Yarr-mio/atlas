import {
  screenDescriptionsOf,
  screenSpecOf,
  selectLinks,
  selectScreenNodes,
} from '@polaris/doc-model';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { useDocumentIncoming } from '@/editors/links';
import { storyboardCards } from '@/editors/storyboard/lib/storyboard-cards';
import type {
  RequirementSource,
  StoryboardFlow,
} from '@/editors/storyboard/lib/storyboard-types';
import { useDocSelector } from '@/shared/collab';

/** 화면 설계 문서에서 스토리보드 카드를 읽는다(노드 · 디스크립션 · 연결 · 기능 명세 · 들어온 연결 · 흐름) */
export function useStoryboard(
  doc: Y.Doc,
  source: RequirementSource | null,
  flows: readonly StoryboardFlow[],
) {
  const nodes = useDocSelector(doc, selectScreenNodes);
  const links = useDocSelector(doc, selectLinks);
  const nodeIds = useMemo(() => nodes.map((node) => node.id), [nodes]);
  const incoming = useDocumentIncoming(nodeIds);
  const descriptions = useMemo(
    () => screenDescriptionsOf(doc, nodes),
    [doc, nodes],
  );
  const { features } = useMemo(
    () => screenSpecOf(doc, nodes, descriptions),
    [doc, nodes, descriptions],
  );
  const cards = useMemo(
    () =>
      storyboardCards({
        nodes,
        descriptions,
        links,
        features,
        incoming,
        source,
        flows,
      }),
    [nodes, descriptions, links, features, incoming, source, flows],
  );
  return { nodes, descriptions, features, cards };
}
