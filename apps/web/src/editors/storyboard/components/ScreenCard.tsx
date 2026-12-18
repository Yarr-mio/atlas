import { SquareArrowOutUpRight } from 'lucide-react';
import { CanvasFocusKind, FrameThumbnail } from '@/editors/design-canvas';
import { CardDescriptions } from '@/editors/storyboard/components/CardDescriptions';
import { CardFooter } from '@/editors/storyboard/components/CardFooter';
import { useStoryboardContext } from '@/editors/storyboard/hooks/storyboard-context';
import type { StoryboardCard } from '@/editors/storyboard/lib/storyboard-cards';
import { IconButton } from '@/ui';

/** 카드 와이어프레임 상자 안 그림 최대 크기(px). 모바일 프레임이 세로로 꽉 찬다 */
const THUMBNAIL_BOUNDS = { maxWidth: 260, maxHeight: 240 };

function CardHead({ card }: { card: StoryboardCard }) {
  const { openCanvas } = useStoryboardContext();
  const { frame } = card;
  return (
    <div className="flex items-start gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="flex items-baseline gap-2">
          {frame.screenId && (
            <span className="text-caption text-text-tertiary">
              {frame.screenId}
            </span>
          )}
          <span className="text-h3 font-bold text-text">{frame.name}</span>
        </h3>
        {frame.screenPath && (
          <p className="text-caption text-text-tertiary">{frame.screenPath}</p>
        )}
      </div>
      <IconButton
        label="디자인 캔버스에서 열기"
        variant="ghost"
        size="sm"
        icon={<SquareArrowOutUpRight />}
        onClick={() =>
          openCanvas({ kind: CanvasFocusKind.Screen, frameId: frame.id })
        }
      />
    </div>
  );
}

function CardWireframe({ card }: { card: StoryboardCard }) {
  const { nodes, descriptions, assets, openCanvas } = useStoryboardContext();
  const { frame } = card;
  return (
    <section aria-label="와이어프레임" className="flex flex-col gap-2">
      <h4 className="text-caption text-text-secondary">와이어프레임</h4>
      <div className="flex items-center justify-center rounded-control bg-surface-subtle p-6">
        <FrameThumbnail
          nodes={nodes}
          frame={frame}
          descriptions={descriptions}
          assets={assets}
          onPin={(description) =>
            openCanvas({
              kind: CanvasFocusKind.Pin,
              frameId: frame.id,
              descriptionId: description.id,
            })
          }
          {...THUMBNAIL_BOUNDS}
        />
      </div>
    </section>
  );
}

/**
 * 화면 카드(SB-1 · C06): 화면 코드 · 이름 · 경로 · ↗ / 왼쪽 와이어프레임 + 번호 핀 / 오른쪽 디스크립션 목록 /
 * 아래 요구사항 · 기능 명세 칩 · `＋ 기능 연결` · 개발 자리
 */
export function ScreenCard({ card }: { card: StoryboardCard }) {
  const { frame } = card;
  return (
    <article
      aria-label={frame.name}
      className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5"
    >
      <CardHead card={card} />
      <div className="grid gap-5 md:grid-cols-2">
        <CardWireframe card={card} />
        <CardDescriptions frameId={frame.id} descriptions={card.descriptions} />
      </div>
      <CardFooter
        frameId={frame.id}
        screenName={frame.name}
        requirements={card.requirements}
        features={card.features}
      />
    </article>
  );
}
