import {
  previewStartFrame,
  type ScreenClick,
  type ScreenNodeView,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import { useMemo, useState } from 'react';
import {
  followClick,
  goBack,
  liveHistory,
  type PreviewHistory,
} from '@/editors/design-canvas/preview/lib/preview-history';

export interface PreviewFlow {
  /** 지금 화면. 카드가 없으면 null */
  readonly current: ScreenNodeView | null;
  /** 시작 화면(PV-1) */
  readonly start: ScreenNodeView | null;
  /** 지금 화면이 처음부터 몇 번째인지(1부터) */
  readonly step: number;
  readonly canGoBack: boolean;
  readonly follow: (click: ScreenClick) => void;
  readonly back: () => void;
  readonly restart: () => void;
}

/**
 * 화면 흐름 미리보기 상태(PV-1~3): 시작 화면부터 클릭 동작을 따라 이동 · 뒤로 · 처음부터.
 * 문서가 바뀌어 지운 화면은 기록에서 건너뛴다
 */
export function usePreviewFlow(nodes: readonly ScreenNodeView[]): PreviewFlow {
  const [history, setHistory] = useState<PreviewHistory>([]);
  const { start, frames } = useMemo(() => {
    const cards = selectStoryboardFrames(nodes);
    return {
      start: previewStartFrame(nodes),
      frames: new Map(cards.map((frame) => [frame.id, frame])),
    };
  }, [nodes]);
  const live = liveHistory(history, new Set(frames.keys()), start?.id ?? null);
  const currentId = live.at(-1);
  return {
    current: currentId === undefined ? null : (frames.get(currentId) ?? null),
    start,
    step: live.length,
    canGoBack: live.length > 1,
    follow: (click) => setHistory(followClick(live, click)),
    back: () => setHistory(goBack(live)),
    restart: () => setHistory([]),
  };
}
