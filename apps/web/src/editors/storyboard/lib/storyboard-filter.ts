import type { FeatureSpecView } from '@polaris/doc-model';
import type { SelectOption } from '@/ui';
import type { StoryboardCard } from '@/editors/storyboard/lib/storyboard-cards';
import {
  requirementLabel,
  type RequirementSource,
  type StoryboardFlow,
} from '@/editors/storyboard/lib/storyboard-types';
import { featureSpecLabel } from '@/shared/feature-spec-label';

/** 필터 "전체 화면". 사용자 흐름은 `flow:<흐름 id>`, 기능 명세는 `feature:<기능 명세 id>`, 나머지 값은 PRD 요구사항 id */
export const ALL_SCREENS = 'all';
const FLOW_PREFIX = 'flow:';
const FEATURE_PREFIX = 'feature:';

const hasRequirement = (card: StoryboardCard, id: string) =>
  card.requirements.some((linked) => linked.requirement.id === id);

const flowValue = (id: string) => `${FLOW_PREFIX}${id}`;

const hasFlow = (card: StoryboardCard, value: string) =>
  card.flows.some((id) => flowValue(id) === value);

const featureValue = (id: string) => `${FEATURE_PREFIX}${id}`;

const hasFeature = (card: StoryboardCard, value: string) =>
  card.features.some(({ feature }) => featureValue(feature.id) === value);

const screenCount = (
  cards: readonly StoryboardCard[],
  matches: (card: StoryboardCard) => boolean,
) => `${cards.filter(matches).length}개 화면`;

/** 필터 값이 맞는 카드인지: 흐름 · 기능 명세 · PRD 요구사항 */
function matchesFilter(card: StoryboardCard, value: string): boolean {
  if (value.startsWith(FLOW_PREFIX)) {
    return hasFlow(card, value);
  }
  if (value.startsWith(FEATURE_PREFIX)) {
    return hasFeature(card, value);
  }
  return hasRequirement(card, value);
}

/** 필터에 둘 기능 묶음: 사용자 흐름과 화면 설계 문서의 기능 명세(SB-3 · W08 결정 6) */
export interface FilterGroups {
  readonly flows: readonly StoryboardFlow[];
  readonly features: readonly FeatureSpecView[];
}

/**
 * 필터 목록(SB-3): 전체 화면 · N개, 사용자 흐름마다 "A · 공고 저장 · N개 화면", 기능 명세마다
 * "공고 저장 · N개 화면", PRD 요구사항마다 "FR-01 · 제목 · N개 화면"
 */
export function filterOptions(
  cards: readonly StoryboardCard[],
  source: RequirementSource | null,
  { flows, features }: FilterGroups,
): SelectOption<string>[] {
  const requirements = source?.requirements ?? [];
  return [
    { value: ALL_SCREENS, label: `전체 화면 · ${cards.length}개` },
    ...flows.map((flow) => ({
      value: flowValue(flow.id),
      label: `${flow.label} · ${screenCount(cards, (card) =>
        hasFlow(card, flowValue(flow.id)),
      )}`,
    })),
    ...features.map((feature) => ({
      value: featureValue(feature.id),
      label: `${featureSpecLabel(feature)} · ${screenCount(cards, (card) =>
        hasFeature(card, featureValue(feature.id)),
      )}`,
    })),
    ...requirements.map((requirement) => ({
      value: requirement.id,
      label: `${requirementLabel(requirement)} · ${screenCount(cards, (card) =>
        hasRequirement(card, requirement.id),
      )}`,
    })),
  ];
}

/** 목록에 없는 값(지운 요구사항 · 기능 명세)은 전체 화면으로 본다 */
export function activeFilter(
  value: string,
  options: readonly SelectOption<string>[],
): string {
  return options.some((option) => option.value === value) ? value : ALL_SCREENS;
}

/** 고른 필터에 맞는 카드만. 같은 화면이 여러 기능 · 요구사항에 나올 수 있다 */
export function filterCards(
  cards: readonly StoryboardCard[],
  value: string,
): StoryboardCard[] {
  if (value === ALL_SCREENS) {
    return [...cards];
  }
  return cards.filter((card) => matchesFilter(card, value));
}
