import {
  descriptionsOfFrame,
  frameLinkTargets,
  type LinkView,
  type ScreenDescriptionView,
  type ScreenNodeView,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import type {
  RequirementSource,
  StoryboardRequirement,
} from '@/editors/storyboard/lib/storyboard-types';

/** 카드 하나에 이어진 요구사항 */
export interface CardRequirement {
  readonly requirement: StoryboardRequirement;
  /** 화면에 바로 단 연결의 id. 요소를 거쳐 이어진 것이면 null */
  readonly linkId: string | null;
}

/** 스토리보드 카드 한 장 = 최상위 프레임 하나(SB-1) */
export interface StoryboardCard {
  readonly frame: ScreenNodeView;
  /** 화면 디스크립션(번호 없음)이 먼저, 그 뒤 요소 디스크립션이 번호 순 */
  readonly descriptions: readonly ScreenDescriptionView[];
  /** 화면에 바로 단 것이 먼저, 그 뒤 요소를 거친 것. PRD 표 순서 */
  readonly requirements: readonly CardRequirement[];
}

function cardRequirements(
  links: readonly LinkView[],
  nodes: readonly ScreenNodeView[],
  frameId: string,
  source: RequirementSource | null,
): CardRequirement[] {
  if (!source) {
    return [];
  }
  const { direct, viaElements } = frameLinkTargets(
    links,
    nodes,
    frameId,
    source.documentId,
  );
  const pick = (linked: (id: string) => boolean) =>
    source.requirements.filter((requirement) => linked(requirement.id));
  return [
    ...pick((id) => direct.has(id)).map((requirement) => ({
      requirement,
      linkId: direct.get(requirement.id) ?? null,
    })),
    ...pick((id) => viaElements.has(id)).map((requirement) => ({
      requirement,
      linkId: null,
    })),
  ];
}

/** 카드 목록: 레이어 순서(프레임만 셈)대로 최상위 프레임마다 한 장. 지운 요구사항으로 간 연결은 보이지 않는다 */
export function storyboardCards(
  nodes: readonly ScreenNodeView[],
  descriptions: readonly ScreenDescriptionView[],
  links: readonly LinkView[],
  source: RequirementSource | null,
): StoryboardCard[] {
  return selectStoryboardFrames(nodes).map((frame) => ({
    frame,
    descriptions: descriptionsOfFrame(descriptions, frame.id),
    requirements: cardRequirements(links, nodes, frame.id, source),
  }));
}
