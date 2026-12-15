import {
  useNodesInitialized,
  useReactFlow,
  useReactFlowStoreApi,
} from '@xyflow/react';
import { useEffect, useRef } from 'react';

const THIRDS = 3;
/** 빈 흐름의 `시작` 단계 가운데를 캔버스 높이의 이 비율에 둔다(위쪽 3분의 1, C24) */
const START_HEIGHT_RATIO = 1 / THIRDS;
const HALF = 2;

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
/**
 * 빈 흐름으로 열면 맞춤 보기 뒤 `시작` 단계를 위쪽 3분의 1로 옮긴다(D12).
 * 도구 + Enter는 화면 가운데에 놓으므로 새 단계가 `시작`과 겹치지 않는다. React Flow 안에서 부른다
 */
function useStartUpperThird(empty: boolean): void {
  const flow = useReactFlow();
  const { viewportStore } = useReactFlowStoreApi();
  const initialized = useNodesInitialized();
  const openedEmpty = useRef(empty);
  const done = useRef(false);
  useEffect(() => {
    if (!initialized || done.current) {
      return;
    }
    done.current = true;
    const [start] = flow.getNodes();
    if (!openedEmpty.current || !start) {
      return;
    }
    const { height } = viewportStore.getState();
    const zoom = flow.getZoom();
    const center = {
      x: start.position.x + (start.measured?.width ?? 0) / HALF,
      y: start.position.y + (start.measured?.height ?? 0) / HALF,
    };
    const lift = (height * (1 / HALF - START_HEIGHT_RATIO)) / zoom;
    void flow.setCenter(center.x, center.y + lift, { zoom });
  }, [initialized, flow, viewportStore]);
}

/** 빈 흐름 첫 화면 자리를 잡는 빈 요소. 캔버스 panels 안에 둔다 */
export function StartUpperThird({ empty }: { empty: boolean }) {
  useStartUpperThird(empty);
  return null;
}
