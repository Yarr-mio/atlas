import { Monitor, Plus } from 'lucide-react';
import { Button } from '@/ui';

/** 빈 스토리보드(SB-8 · C25): 카드 없음 + 가운데 `＋ 화면 추가` */
export function StoryboardEmpty({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="flex w-80 flex-col items-center gap-2 rounded-card border border-dashed border-border-strong bg-surface px-8 py-8 text-center">
        <span className="flex size-10 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-5">
          <Monitor aria-hidden />
        </span>
        <h3 className="text-body font-bold text-text">아직 화면이 없습니다</h3>
        <p className="text-body-sm text-text-secondary">
          화면을 추가하면 와이어프레임과 디스크립션이 여기 카드로 모입니다
        </p>
        <Button size="sm" leadingIcon={<Plus aria-hidden />} onClick={onAdd}>
          화면 추가
        </Button>
      </div>
    </div>
  );
}
