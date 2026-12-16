import {
  descriptionsOfFrame,
  descriptionsOfNode,
  nextPinNumber,
  pinLabel,
  type ScreenDescriptionView,
  type ScreenNodeView,
} from '@polaris/doc-model';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions';
import { DescriptionForm } from '@/editors/design-canvas/panel/components/DescriptionForm';
import { DescriptionItem } from '@/editors/design-canvas/panel/components/DescriptionItem';
import { useDescriptionWriter } from '@/editors/design-canvas/panel/hooks/use-description-writer';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { Button } from '@/ui';

function SectionTitle({ title, count }: { title: string; count: string }) {
  return (
    <h3 className="flex items-baseline gap-2">
      <span className={PANEL_SECTION_TITLE}>{title}</span>
      <span className="text-caption text-text-tertiary">{count}</span>
    </h3>
  );
}

function DescriptionList({
  items,
}: {
  items: readonly ScreenDescriptionView[];
}) {
  return items.length > 0 ? (
    <ul className="flex flex-col gap-1">
      {items.map((description) => (
        <DescriptionItem key={description.id} description={description} />
      ))}
    </ul>
  ) : null;
}

/**
 * 요소 패널 디스크립션 절(CV-30 · DS-1 · C05): 이 요소의 디스크립션 목록 → 새 입력칸 · `추가`.
 * 더하면 요소 위에 다음 번호 핀이 붙는다
 */
export function ElementDescriptionSection({ node }: { node: ScreenNodeView }) {
  const { nodes } = useScreenPanel();
  const { descriptions } = useDescriptionsContext();
  const writer = useDescriptionWriter();
  const mine = descriptionsOfNode(descriptions, node.id);
  const next = nextPinNumber(descriptions, nodes, node.id);
  return (
    <section aria-label="디스크립션" className={PANEL_SECTION}>
      <SectionTitle title="디스크립션" count={`이 요소 ${mine.length}`} />
      <DescriptionList items={mine} />
      <DescriptionForm
        submitLabel="추가"
        {...(next === null
          ? {}
          : { hint: `요소 위에 다음 번호 핀(${pinLabel(next)})이 붙는다` })}
        onSubmit={(text) => writer.add(node.id, text)}
      />
    </section>
  );
}

/**
 * 스토리보드 `＋ 디스크립션 추가`(SB-9)로 열렸는지. 그렇다면 절을 패널 위로 스크롤하고 요청을 지운다
 * (입력칸은 처음부터 열려 커서를 받는다)
 */
function useDescribeRequest(frameId: string) {
  const { describing, setDescribing } = useDescriptionsContext();
  const requested = describing === frameId;
  const [opened] = useState(requested);
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (requested) {
      sectionRef.current?.scrollIntoView({ block: 'start' });
      setDescribing(null);
    }
  }, [requested, setDescribing]);
  return { opened, sectionRef };
}

/**
 * 프레임 패널 화면 디스크립션 절(CV-31 · C10): 화면 디스크립션(번호 없음)이 먼저, 그 뒤 프레임 안 요소 디스크립션이
 * 번호 순으로 모여 보인다. `＋ 화면 디스크립션 추가 (핀 없음)`으로 입력칸을 연다
 */
export function FrameDescriptionSection({ frame }: { frame: ScreenNodeView }) {
  const { descriptions } = useDescriptionsContext();
  const writer = useDescriptionWriter();
  const { opened, sectionRef } = useDescribeRequest(frame.id);
  const [adding, setAdding] = useState(opened);
  const items = descriptionsOfFrame(descriptions, frame.id);
  return (
    <section
      ref={sectionRef}
      aria-label="화면 디스크립션"
      className={PANEL_SECTION}
    >
      <SectionTitle title="화면 디스크립션" count={String(items.length)} />
      <DescriptionList items={items} />
      {adding ? (
        <DescriptionForm
          submitLabel="추가"
          autoFocus
          onSubmit={(text) => {
            writer.add(frame.id, text);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus />}
          className="self-start"
          onClick={() => setAdding(true)}
        >
          화면 디스크립션 추가 (핀 없음)
        </Button>
      )}
    </section>
  );
}
