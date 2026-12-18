import {
  policiesOf,
  type ScreenNodeView,
  screenSpecOf,
  statesOf,
} from '@polaris/doc-model';
import { ChevronRight, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { PANEL_SECTION_TITLE } from '@/editors/canvas';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions';
import { DescriptionLinks } from '@/editors/design-canvas/panel/linked-spec/components/DescriptionLinks';
import { FeatureList } from '@/editors/design-canvas/panel/linked-spec/components/FeatureList';
import { PolicyUses } from '@/editors/design-canvas/panel/linked-spec/components/PolicyUses';
import { TraceSection } from '@/editors/design-canvas/panel/linked-spec/components/SpecPlaceholders';
import { StateList } from '@/editors/design-canvas/panel/linked-spec/components/StateList';
import { useLinkedSpecContext } from '@/editors/design-canvas/panel/linked-spec/hooks/linked-spec-context';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { Button, cx } from '@/ui';

/** 펼친 내용: 설계 위치로 돌아가기 → 화면 상태 → 요소 설명 → 기능 명세 → 설명 연결 · 흐름 단계 → 공통 정책 */
function LinkedSpecBody({ node }: { node: ScreenNodeView }) {
  const { doc, nodes } = useScreenPanel();
  const { descriptions } = useDescriptionsContext();
  const { canReturn, returnToDesign } = useLinkedSpecContext();
  const spec = useMemo(
    () => screenSpecOf(doc, nodes, descriptions),
    [doc, nodes, descriptions],
  );
  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<Undo2 />}
        disabled={!canReturn}
        className="self-start"
        onClick={returnToDesign}
      >
        설계 위치로 돌아가기
      </Button>
      <StateList owner={node.id} states={statesOf(spec, node.id)} />
      <DescriptionLinks node={node} />
      <FeatureList key={node.id} node={node} spec={spec} />
      <TraceSection node={node} spec={spec} />
      <PolicyUses
        owner={node.id}
        uses={policiesOf(spec, node.id)}
        title="공통 정책"
      />
    </div>
  );
}

/** `연결 명세 열기`로 펼쳐졌으면 패널을 이 절 머리로 스크롤한다(결정 8). 머리를 눌러 펼칠 때는 그대로 둔다 */
function useScrollOnArrival() {
  const { open, scrollPending, scrolled } = useLinkedSpecContext();
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open && scrollPending) {
      sectionRef.current?.scrollIntoView({ block: 'start' });
      scrolled();
    }
  }, [open, scrollPending, scrolled]);
  return sectionRef;
}

/**
 * 접힌 연결 명세 절(10절 · SP-1 · C05 · C10). 펼침은 편집기가 들고 있어 다른 화면 · 요소를 골라도 남는다.
 * 펼치면 그때의 선택 · 확대 · 위치를 기억해 `설계 위치로 돌아가기`(SP-10)로 돌아온다
 */
export function LinkedSpecSection({ node }: { node: ScreenNodeView }) {
  const { open, setOpen } = useLinkedSpecContext();
  const sectionRef = useScrollOnArrival();
  return (
    <section
      ref={sectionRef}
      aria-label="연결 명세"
      className="border-t border-border-subtle"
    >
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
        onClick={() => setOpen(!open)}
      >
        <ChevronRight
          aria-hidden
          className={cx(
            'size-4 text-icon transition-transform',
            open && 'rotate-90',
          )}
        />
        <span className={PANEL_SECTION_TITLE}>연결 명세</span>
      </button>
      {open && <LinkedSpecBody node={node} />}
    </section>
  );
}
