import type { SelectOption } from '@/ui';
import type { StoryboardCard } from '@/editors/storyboard/lib/storyboard-cards';
import {
  requirementLabel,
  type RequirementSource,
  type StoryboardFlow,
} from '@/editors/storyboard/lib/storyboard-types';

/** 필터 "전체 화면". 기능은 `flow:<흐름 id>`, 나머지 값은 PRD 요구사항 id */
export const ALL_SCREENS = 'all';
const FLOW_PREFIX = 'flow:';

const hasRequirement = (card: StoryboardCard, id: string) =>
  card.requirements.some((linked) => linked.requirement.id === id);

const flowValue = (id: string) => `${FLOW_PREFIX}${id}`;

const hasFlow = (card: StoryboardCard, value: string) =>
  card.flows.some((id) => flowValue(id) === value);

/**
 * 필터 목록(SB-3): 전체 화면 · N개, 기능(사용자 흐름)마다 "A · 공고 저장 · N개 화면", PRD 요구사항마다
 * "FR-01 · 제목 · N개 화면"
 */
export function filterOptions(
  cards: readonly StoryboardCard[],
  source: RequirementSource | null,
  flows: readonly StoryboardFlow[],
): SelectOption<string>[] {
  const requirements = source?.requirements ?? [];
  return [
    { value: ALL_SCREENS, label: `전체 화면 · ${cards.length}개` },
    ...flows.map((flow) => ({
      value: flowValue(flow.id),
      label: `${flow.label} · ${
        cards.filter((card) => hasFlow(card, flowValue(flow.id))).length
      }개 화면`,
    })),
    ...requirements.map((requirement) => ({
      value: requirement.id,
      label: `${requirementLabel(requirement)} · ${
        cards.filter((card) => hasRequirement(card, requirement.id)).length
      }개 화면`,
    })),
  ];
}

/** 목록에 없는 값(지운 요구사항)은 전체 화면으로 본다 */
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
  return cards.filter((card) =>
    value.startsWith(FLOW_PREFIX)
      ? hasFlow(card, value)
      : hasRequirement(card, value),
  );
}
