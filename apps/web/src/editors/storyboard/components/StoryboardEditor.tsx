import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type { CanvasFocus } from '@/editors/design-canvas';
import { DevLinksProvider } from '@/editors/links/panel';
import { AddScreenDialog } from '@/editors/storyboard/components/AddScreenDialog';
import { ScreenCard } from '@/editors/storyboard/components/ScreenCard';
import { StoryboardEmpty } from '@/editors/storyboard/components/StoryboardEmpty';
import { StoryboardHeader } from '@/editors/storyboard/components/StoryboardHeader';
import {
  StoryboardContext,
  type StoryboardValue,
} from '@/editors/storyboard/hooks/storyboard-context';
import { useAddScreen } from '@/editors/storyboard/hooks/use-add-screen';
import { useFeatureLinks } from '@/editors/storyboard/hooks/use-feature-links';
import { useRequirementLinks } from '@/editors/storyboard/hooks/use-requirement-links';
import { useStoryboard } from '@/editors/storyboard/hooks/use-storyboard';
import type { StoryboardCard } from '@/editors/storyboard/lib/storyboard-cards';
import {
  activeFilter,
  ALL_SCREENS,
  filterCards,
  filterOptions,
} from '@/editors/storyboard/lib/storyboard-filter';
import type {
  RequirementSource,
  StoryboardFlow,
} from '@/editors/storyboard/lib/storyboard-types';
import type { AssetTarget } from '@/shared/asset-upload';
import type { UndoOrigin } from '@/shared/undo';

export interface StoryboardEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 와이어프레임 이미지를 받을 프로젝트 */
  assets?: AssetTarget;
  /** 이을 수 있는 PRD 요구사항. 아직 읽지 못했으면 null */
  requirements: RequirementSource | null;
  /** 같은 프로젝트 사용자 흐름(기능 필터 · 흐름을 거친 연결, SB-3 · SB-6). 없으면 빈 목록 */
  flows?: readonly StoryboardFlow[];
  /** 디자인 캔버스로 가서 할 일(SB-4 · 5 · 9) */
  onOpenCanvas: (focus: CanvasFocus) => void;
}

/** 회색 영역 카드 목록. 넓은 화면은 2열(SB-1) */
function CardGrid({ cards }: { cards: readonly StoryboardCard[] }) {
  return (
    <ul aria-label="화면 카드" className="grid gap-4 p-6 2xl:grid-cols-2">
      {cards.map((card) => (
        <li key={card.frame.id}>
          <ScreenCard card={card} />
        </li>
      ))}
    </ul>
  );
}

/** 스토리보드 상태: 카드 · 필터 · 쓰기 */
const NO_FLOWS: readonly StoryboardFlow[] = [];

function useStoryboardEditor({
  doc,
  undoOrigin,
  assets,
  requirements,
  flows = NO_FLOWS,
  onOpenCanvas,
}: StoryboardEditorProps) {
  const { nodes, descriptions, features, cards } = useStoryboard(
    doc,
    requirements,
    flows,
  );
  const [filter, setFilter] = useState(ALL_SCREENS);
  const options = filterOptions(cards, requirements, { flows, features });
  const active = activeFilter(filter, options);
  const { link, unlink } = useRequirementLinks(
    doc,
    undoOrigin,
    requirements?.documentId,
  );
  const { linkFeature, unlinkFeature } = useFeatureLinks(doc, undoOrigin);
  const value = useMemo<StoryboardValue>(
    () => ({
      nodes,
      descriptions,
      assets,
      requirements,
      features,
      openCanvas: onOpenCanvas,
      link,
      unlink,
      linkFeature,
      unlinkFeature,
    }),
    [
      nodes,
      descriptions,
      assets,
      requirements,
      features,
      onOpenCanvas,
      link,
      unlink,
      linkFeature,
      unlinkFeature,
    ],
  );
  return {
    value,
    cards,
    shown: filterCards(cards, active),
    filter: { active, options, choose: setFilter },
    addScreen: useAddScreen(doc, undoOrigin, nodes),
  };
}

/**
 * 스토리보드(SB-1 ~ SB-9 · C06 · C25): 흰 영역(제목 · 필터 · `＋ 화면 추가`) 아래 회색 영역에 디자인 캔버스의
 * 최상위 프레임마다 카드 한 장. 카드에서 디자인 캔버스로 넘어가 프레임 · 핀 · 디스크립션 입력칸을 연다
 */
export function StoryboardEditor(props: StoryboardEditorProps) {
  const { value, cards, shown, filter, addScreen } = useStoryboardEditor(props);
  const [adding, setAdding] = useState(false);
  return (
    <StoryboardContext value={value}>
      <div className="flex min-h-full flex-col">
        <StoryboardHeader
          filter={filter.active}
          options={filter.options}
          filterDisabled={cards.length === 0}
          onFilter={filter.choose}
          onAdd={() => setAdding(true)}
        />
        <div className="flex flex-1 flex-col bg-surface-canvas">
          {cards.length === 0 ? (
            <StoryboardEmpty onAdd={() => setAdding(true)} />
          ) : (
            <DevLinksProvider doc={props.doc}>
              <CardGrid cards={shown} />
            </DevLinksProvider>
          )}
        </div>
      </div>
      <AddScreenDialog
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={addScreen}
      />
    </StoryboardContext>
  );
}
