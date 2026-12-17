import { PlanningKind } from '@polaris/schema';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useCallback } from 'react';
import { ScreensView } from '@/features/planning-document/lib/screens-view';

/** 흐름 단계 `연결 명세 열기`(SP-11): 화면 설계 디자인 캔버스로 가서 그 화면 · 요소를 고르고 연결 명세를 펼친다 */
export function useOpenSpec(): (nodeId: string) => void {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const navigate = useNavigate();
  return useCallback(
    (nodeId: string) =>
      void navigate({
        to: '/w/$ws/p/$projectKey/planning/$kind',
        params: { ws, projectKey, kind: PlanningKind.enum.screens },
        search: { view: ScreensView.Canvas, spec: nodeId },
      }),
    [ws, projectKey, navigate],
  );
}
