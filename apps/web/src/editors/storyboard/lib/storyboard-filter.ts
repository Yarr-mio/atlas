import type { SelectOption } from '@/ui';
import type { StoryboardCard } from '@/editors/storyboard/lib/storyboard-cards';
import {
  requirementLabel,
  type RequirementSource,
} from '@/editors/storyboard/lib/storyboard-types';

/** 필터 "전체 화면". 나머지 값은 PRD 요구사항 id */
export const ALL_SCREENS = 'all';

const hasRequirement = (card: StoryboardCard, id: string) =>
  card.requirements.some((linked) => linked.requirement.id === id);

/**
 * 필터 목록(SB-3): 전체 화면 · N개, 그 뒤 PRD 요구사항마다 "FR-01 · 제목 · N개 화면".
 * 기능(기능 명세) 항목은 기능 명세 데이터가 생기면 더한다
 */
export function filterOptions(
  cards: readonly StoryboardCard[],
  source: RequirementSource | null,
): SelectOption<string>[] {
  const requirements = source?.requirements ?? [];
  return [
    { value: ALL_SCREENS, label: `전체 화면 · ${cards.length}개` },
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

/** 고른 필터에 맞는 카드만. 같은 화면이 여러 요구사항에 나올 수 있다 */
export function filterCards(
  cards: readonly StoryboardCard[],
  value: string,
): StoryboardCard[] {
  return value === ALL_SCREENS
    ? [...cards]
    : cards.filter((card) => hasRequirement(card, value));
}
