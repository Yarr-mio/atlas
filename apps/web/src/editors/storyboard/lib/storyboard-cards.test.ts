import {
  ensureSchemaVersion,
  selectLinks,
  selectScreenNodes,
  screenDescriptionsOf,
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
  seedStoryboard,
} from '@/editors/storyboard/testing/storyboard-fixture';

const SCREENS_DOCUMENT = crypto.randomUUID();

function seeded() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const ids = seedStoryboard(doc);
  const nodes = selectScreenNodes(doc);
  const input = {
    nodes,
    descriptions: screenDescriptionsOf(doc, nodes),
    links: selectLinks(doc),
    source: REQUIREMENTS,
    flows: [],
  };
  return { ids, input };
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
