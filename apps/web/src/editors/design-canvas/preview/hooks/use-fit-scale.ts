import { type RefObject, useEffect, useState } from 'react';
import {
  fitScale,
  type PreviewSize,
} from '@/editors/design-canvas/preview/lib/preview-fit';

const UNMEASURED: PreviewSize = { width: 0, height: 0 };

/** 무대 크기를 재어 카드 프레임이 다 들어가는 배율을 돌려준다(창 크기가 바뀌면 다시) */
export function useFitScale(
  stageRef: RefObject<HTMLElement | null>,
  frame: PreviewSize,
): number {
  const [stage, setStage] = useState(UNMEASURED);
  useEffect(() => {
    const element = stageRef.current;
    if (!element) {
      return;
    }
    const measure = () =>
      setStage({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [stageRef]);
  return fitScale(frame, stage);
}
