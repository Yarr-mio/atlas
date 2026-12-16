import { Panel } from '@xyflow/react';
import type { ReactNode } from 'react';
import { Play } from 'lucide-react';
import { Button } from '@/ui';

/**
 * 캔버스 오른쪽 위: assets(`UI 에셋`, W07-03) · `▶ 미리보기`(W07-02) · 끝에 extra(`?` 단축키 표, W06-07).
 * 미리보기는 자리만 꺼 둔다. 프레임 추가는 도구 모음 프레임 도구와 빈 캔버스 단추로만 한다(W06 결정 7)
 */
export function CanvasTopBar({
  assets,
  extra,
}: {
  assets?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <Panel position="top-right" className="flex items-center gap-2">
      {assets}
      <Button size="sm" variant="secondary" leadingIcon={<Play />} disabled>
        미리보기
      </Button>
      {extra}
    </Panel>
  );
}
