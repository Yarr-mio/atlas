import {
  deleteItem,
  ensureSchemaVersion,
  linkFeatureSpec,
  screenDescriptionsOf,
  screenSpecOf,
  selectLinks,
  selectScreenNodes,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { storyboardCards } from '@/editors/storyboard/lib/storyboard-cards';
import {
  activeFilter,
  filterCards,
  filterOptions,
} from '@/editors/storyboard/lib/storyboard-filter';
import type { StoryboardFlow } from '@/editors/storyboard/lib/storyboard-types';
import {
  REQUIREMENTS,
  seedFeatures,
  seedStoryboard,
} from '@/editors/storyboard/testing/storyboard-fixture';

function filterOf(doc: Y.Doc, flows: readonly StoryboardFlow[] = []) {
  const nodes = selectScreenNodes(doc);
  const descriptions = screenDescriptionsOf(doc, nodes);
  const { features } = screenSpecOf(doc, nodes, descriptions);
  const cards = storyboardCards({
    nodes,
    descriptions,
    links: selectLinks(doc),
    features,
    incoming: [],
    source: REQUIREMENTS,
    flows,
  });
  return {
    cards,
    options: filterOptions(cards, REQUIREMENTS, { flows, features }),
  };
}

function seeded() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const ids = seedStoryboard(doc);
  return { doc, ids, features: seedFeatures(doc, ids) };
}

const valueOf = (
  options: ReturnType<typeof filterOptions>,
  label: string,
): string => {
  const option = options.find((candidate) => candidate.label === label);
  if (!option) {
    throw new Error(`필터 "${label}"가 없다`);
  }
  return option.value;
};

const names = (cards: ReturnType<typeof filterCards>) =>
  cards.map((card) => card.frame.name);

describe('스토리보드 필터 기능 명세 묶음 (SB-3 · W08 결정 6)', () => {
  it('흐름 묶음 다음에 기능 명세마다 "이름 · N개 화면", 그 다음 PRD 요구사항', () => {
    const { doc, ids, features } = seeded();
    linkFeatureSpec(doc, features.saveFeature, ids.list);
    const flows: StoryboardFlow[] = [
      {
        id: 'flow-1',
        label: 'A · 공고 보기',
        steps: [{ targets: [ids.list] }],
      },
    ];

    const { options } = filterOf(doc, flows);
    expect(options.map((option) => option.label)).toEqual([
      '전체 화면 · 2개',
      'A · 공고 보기 · 1개 화면',
      '공고 저장 · 2개 화면',
      '상세 열기 · 1개 화면',
      'FR-01 · 공고 저장 · 1개 화면',
      'FR-02 · 상세 다시 열기 · 1개 화면',
    ]);
  });

  it('기능 명세를 고르면 그것을 화면 · 요소에 단 카드만 남는다', () => {
    const { doc } = seeded();
    const { cards, options } = filterOf(doc);

    expect(
      names(filterCards(cards, valueOf(options, '공고 저장 · 1개 화면'))),
    ).toEqual(['공고 상세']);
    expect(
      names(filterCards(cards, valueOf(options, '상세 열기 · 1개 화면'))),
    ).toEqual(['공고 목록']);
  });

  it('지운 기능 명세는 목록에서 빠지고, 고른 채 지우면 전체 화면으로 돌아간다', () => {
    const { doc, features } = seeded();
    const chosen = valueOf(filterOf(doc).options, '공고 저장 · 1개 화면');
    deleteItem(doc, features.saveFeature);

    const { options } = filterOf(doc);
    expect(options.map((option) => option.label)).toEqual([
      '전체 화면 · 2개',
      '상세 열기 · 1개 화면',
      'FR-01 · 공고 저장 · 1개 화면',
      'FR-02 · 상세 다시 열기 · 1개 화면',
    ]);
    expect(activeFilter(chosen, options)).toBe('all');
  });
});
