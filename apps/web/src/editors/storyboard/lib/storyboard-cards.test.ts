import {
  deleteItem,
  ensureSchemaVersion,
  linkFeatureSpec,
  screenDescriptionsOf,
  screenSpecOf,
  selectLinks,
  selectScreenNodes,
} from '@polaris/doc-model';
import type { LinkIncoming } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  RequirementRoute,
  storyboardCards,
} from '@/editors/storyboard/lib/storyboard-cards';
import {
  FR_REOPEN,
  FR_SAVE,
  PRD_DOCUMENT,
  REQUIREMENTS,
  seedFeatures,
  seedStoryboard,
} from '@/editors/storyboard/testing/storyboard-fixture';

const SCREENS_DOCUMENT = crypto.randomUUID();

function inputOf(doc: Y.Doc) {
  const nodes = selectScreenNodes(doc);
  const descriptions = screenDescriptionsOf(doc, nodes);
  return {
    nodes,
    descriptions,
    links: selectLinks(doc),
    features: screenSpecOf(doc, nodes, descriptions).features,
    incoming: [],
    source: REQUIREMENTS,
    flows: [],
  };
}

function seededDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return { doc, ids: seedStoryboard(doc) };
}

function seeded() {
  const { doc, ids } = seededDoc();
  return { ids, input: inputOf(doc) };
}

function incomingLink(
  targetItem: string,
  requirementId: string,
  deleted = false,
): LinkIncoming {
  return {
    target: { documentId: SCREENS_DOCUMENT, itemKey: targetItem },
    source: {
      documentId: PRD_DOCUMENT,
      itemKey: requirementId,
      documentKind: 'prd',
      kind: 'requirement',
      label: '',
      code: null,
      deleted,
    },
  };
}

const routesOf = (cards: ReturnType<typeof storyboardCards>, name: string) =>
  cards
    .find((card) => card.frame.name === name)
    ?.requirements.map(({ requirement, route }) => [requirement.id, route]);

describe('스토리보드 카드 요구사항 (SB-3 · SB-6 · W08 결정 3)', () => {
  it('다른 문서에서 화면 안 요소로 들어온 연결을 "다른 문서" 길로 센다', () => {
    const { ids, input } = seeded();
    const cards = storyboardCards({
      ...input,
      incoming: [incomingLink(ids.saveButton, FR_REOPEN.id)],
    });
    expect(routesOf(cards, '공고 상세')).toEqual([
      [FR_SAVE.id, RequirementRoute.Direct],
      [FR_REOPEN.id, RequirementRoute.Incoming],
    ]);
  });

  it('바로 이은 요구사항이 들어온 연결로도 겹치면 한 번만, 출발이 지워진 들어온 연결은 세지 않는다', () => {
    const { ids, input } = seeded();
    const cards = storyboardCards({
      ...input,
      incoming: [
        incomingLink(ids.detail, FR_SAVE.id),
        incomingLink(ids.saveButton, FR_SAVE.id),
        incomingLink(ids.saveButton, FR_REOPEN.id, true),
      ],
    });
    expect(routesOf(cards, '공고 상세')).toEqual([
      [FR_SAVE.id, RequirementRoute.Direct],
    ]);
  });
});

const featuresOfCard = (
  cards: ReturnType<typeof storyboardCards>,
  name: string,
) =>
  cards
    .find((card) => card.frame.name === name)
    ?.features.map(({ feature, route, nodeId }) => [
      feature.name,
      route,
      nodeId,
    ]);

describe('스토리보드 카드 기능 명세 (SB-3 · W08 결정 6)', () => {
  it('요소에 단 기능 명세는 "요소" 길로, 화면에 바로 단 것은 "바로" 길로 먼저 센다', () => {
    const { doc, ids } = seededDoc();
    const { saveFeature } = seedFeatures(doc, ids);
    linkFeatureSpec(doc, saveFeature, ids.list);

    const cards = storyboardCards(inputOf(doc));
    expect(featuresOfCard(cards, '공고 목록')).toEqual([
      ['공고 저장', RequirementRoute.Direct, ids.list],
      ['상세 열기', RequirementRoute.Element, ids.listButton],
    ]);
    expect(featuresOfCard(cards, '공고 상세')).toEqual([
      ['공고 저장', RequirementRoute.Element, ids.saveButton],
    ]);
  });

  it('지운 기능 명세와 지운 요소에 단 기능 명세는 세지 않는다', () => {
    const { doc, ids } = seededDoc();
    const { saveFeature, openFeature } = seedFeatures(doc, ids);
    linkFeatureSpec(doc, openFeature, ids.detail);
    deleteItem(doc, saveFeature);
    deleteItem(doc, ids.listButton);

    const cards = storyboardCards(inputOf(doc));
    expect(featuresOfCard(cards, '공고 목록')).toEqual([]);
    expect(featuresOfCard(cards, '공고 상세')).toEqual([
      ['상세 열기', RequirementRoute.Direct, ids.detail],
    ]);
  });
});
