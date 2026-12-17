import {
  flowLabel,
  selectFlowCanvas,
  selectFlows,
  selectLinks,
  traceLinksFrom,
} from '@polaris/doc-model';
import type * as Y from 'yjs';
import type { StoryboardFlow } from '@/editors/storyboard';

/** 사용자 흐름마다 단계가 이은 항목(SB-3 기능 필터 · SB-6 흐름을 거친 연결). 흐름 순서 · 단계 순서대로 */
export function selectStoryboardFlows(doc: Y.Doc): StoryboardFlow[] {
  const links = selectLinks(doc);
  return selectFlows(doc).map((flow) => ({
    id: flow.id,
    label: flowLabel(flow),
    steps: selectFlowCanvas(doc, flow.id).steps.map((step) => ({
      targets: traceLinksFrom(links, step.id).map((link) => link.targetItem),
    })),
  }));
}
