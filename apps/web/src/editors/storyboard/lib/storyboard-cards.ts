import {
  descriptionsOfFrame,
  type FeatureSpecView,
  frameLinkTargets,
  type LinkView,
  type ScreenDescriptionView,
  type ScreenNodeView,
  screenDescendants,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import type { LinkIncoming } from '@polaris/schema';
import type {
  RequirementSource,
  StoryboardFlow,
  StoryboardRequirement,
} from '@/editors/storyboard/lib/storyboard-types';

/** 요구사항이 화면에 이어진 길: 화면에 바로 · 요소를 거쳐 · 흐름 단계를 거쳐 · 다른 문서에서 이 화면 · 요소로(SB-6) */
export const RequirementRoute = {
  Direct: 'direct',
  Element: 'element',
  Flow: 'flow',
  Incoming: 'incoming',
} as const;
export type RequirementRoute =
  (typeof RequirementRoute)[keyof typeof RequirementRoute];

/** 카드 하나에 이어진 요구사항 */
export interface CardRequirement {
  readonly requirement: StoryboardRequirement;
  readonly route: RequirementRoute;
}

/** 기능 명세가 화면에 이어진 길: 화면에 바로 · 요소를 거쳐 */
export type FeatureRoute =
  typeof RequirementRoute.Direct | typeof RequirementRoute.Element;

/** 카드 하나에 이어진 기능 명세(SB-3 · W08 결정 6) */
export interface CardFeature {
  readonly feature: FeatureSpecView;
  readonly route: FeatureRoute;
  /** 기능 명세를 단 노드: 화면에 바로 달았으면 화면, 아니면 처음 단 요소 */
  readonly nodeId: string;
}

/** 스토리보드 카드 한 장 = 최상위 프레임 하나(SB-1) */
export interface StoryboardCard {
  readonly frame: ScreenNodeView;
  /** 화면 디스크립션(번호 없음)이 먼저, 그 뒤 요소 디스크립션이 번호 순 */
  readonly descriptions: readonly ScreenDescriptionView[];
  /** 화면에 바로 단 것, 요소를 거친 것, 흐름 단계를 거친 것, 다른 문서에서 들어온 것 순. 각각 PRD 표 순서 */
  readonly requirements: readonly CardRequirement[];
  /** 화면에 바로 단 것, 요소에 단 것 순. 각각 연결 명세의 기능 명세 순서 */
  readonly features: readonly CardFeature[];
  /** 이 화면(안 요소 포함)을 단계에서 이은 흐름 id(기능 필터, SB-3) */
  readonly flows: readonly string[];
}

/** 화면과 그 안 요소 id */
function frameItems(
  nodes: readonly ScreenNodeView[],
  frameId: string,
): Set<string> {
  const inside = screenDescendants(nodes, frameId);
  inside.add(frameId);
  return inside;
}

/** 이 화면(안 요소 포함)을 이은 흐름 단계 */
function frameSteps(
  inside: ReadonlySet<string>,
  flows: readonly StoryboardFlow[],
) {
  return flows.map((flow) => ({
    id: flow.id,
    steps: flow.steps.filter((step) =>
      step.targets.some((target) => inside.has(target)),
    ),
  }));
}

/**
 * 카드를 만드는 데 읽는 것: 화면 설계 노드 · 디스크립션 · 연결 · 기능 명세, 다른 문서에서 이 문서로 들어온
 * 연결(투영본), PRD 요구사항, 사용자 흐름
 */
export interface StoryboardInput {
  readonly nodes: readonly ScreenNodeView[];
  readonly descriptions: readonly ScreenDescriptionView[];
  readonly links: readonly LinkView[];
  /** 살아 있는 기능 명세와 그것을 단 살아 있는 대상(doc-model `screenSpecOf`) */
  readonly features: readonly FeatureSpecView[];
  readonly incoming: readonly LinkIncoming[];
  readonly source: RequirementSource | null;
  readonly flows: readonly StoryboardFlow[];
}

/** 다른 문서에서 이 화면(안 요소 포함)으로 건 연결의 출발 항목. 출발이 지워진 것은 세지 않는다 */
function incomingSources(
  incoming: readonly LinkIncoming[],
  inside: ReadonlySet<string>,
): Set<string> {
  return new Set(
    incoming
      .filter(
        ({ target, source }) => inside.has(target.itemKey) && !source.deleted,
      )
      .map(({ source }) => source.itemKey),
  );
}

interface FrameRoutes {
  readonly frameId: string;
  readonly viaFlows: ReadonlySet<string>;
  readonly viaIncoming: ReadonlySet<string>;
}

function cardRequirements(
  { links, nodes, source }: StoryboardInput,
  { frameId, viaFlows, viaIncoming }: FrameRoutes,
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
  const routeOf = (id: string): RequirementRoute | null =>
    direct.has(id)
      ? RequirementRoute.Direct
      : viaElements.has(id)
        ? RequirementRoute.Element
        : viaFlows.has(id)
          ? RequirementRoute.Flow
          : viaIncoming.has(id)
            ? RequirementRoute.Incoming
            : null;
  const order = Object.values(RequirementRoute);
  return source.requirements
    .flatMap((requirement) => {
      const route = routeOf(requirement.id);
      return route ? [{ requirement, route }] : [];
    })
    .sort((a, b) => order.indexOf(a.route) - order.indexOf(b.route));
}

function cardFeatures(
  features: readonly FeatureSpecView[],
  frameId: string,
  inside: ReadonlySet<string>,
): CardFeature[] {
  const linked = features.flatMap((feature): CardFeature[] => {
    if (feature.targets.includes(frameId)) {
      return [{ feature, route: RequirementRoute.Direct, nodeId: frameId }];
    }
    const element = feature.targets.find((target) => inside.has(target));
    return element
      ? [{ feature, route: RequirementRoute.Element, nodeId: element }]
      : [];
  });
  return [
    ...linked.filter(({ route }) => route === RequirementRoute.Direct),
    ...linked.filter(({ route }) => route === RequirementRoute.Element),
  ];
}

/**
 * 카드 목록: 레이어 순서(프레임만 셈)대로 최상위 프레임마다 한 장. 지운 요구사항으로 간 연결은 보이지 않는다.
 * 흐름 단계가 이 화면과 요구사항을 함께 이었으면 그 요구사항은 "흐름을 거쳐" 이어진 것이고, PRD 등 다른 문서에서
 * 이 화면 · 요소로 건 연결도 센다(SB-3 · W08 결정 3). 같은 요구사항은 여러 길로 이어져도 한 번만.
 * 기능 명세는 화면이나 그 안 요소에 단 것을 센다(W08 결정 6)
 */
export function storyboardCards(input: StoryboardInput): StoryboardCard[] {
  const { nodes, descriptions, features, incoming, flows } = input;
  return selectStoryboardFrames(nodes).map((frame) => {
    const inside = frameItems(nodes, frame.id);
    const touched = frameSteps(inside, flows).filter(
      (flow) => flow.steps.length > 0,
    );
    const viaFlows = new Set(
      touched.flatMap((flow) => flow.steps.flatMap((step) => step.targets)),
    );
    return {
      frame,
      descriptions: descriptionsOfFrame(descriptions, frame.id),
      requirements: cardRequirements(input, {
        frameId: frame.id,
        viaFlows,
        viaIncoming: incomingSources(incoming, inside),
      }),
      features: cardFeatures(features, frame.id, inside),
      flows: touched.map((flow) => flow.id),
    };
  });
}
