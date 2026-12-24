import { PlanningKind } from '@polaris/schema';
import type { CanvasCapture } from '@/shared/export';

/** 화면의 캔버스를 그림으로 담는 문서(IA · 정책 정의표 · 사용자 흐름) */
const CANVAS_KINDS: ReadonlySet<PlanningKind> = new Set([
  PlanningKind.enum.ia,
  PlanningKind.enum.policy,
  PlanningKind.enum.flow,
]);

/** 지금 내보낼 수 있는지: 캔버스 문서는 캔버스가 담기 함수를 건 뒤 */
export const canExport = (
  kind: PlanningKind,
  capture: CanvasCapture | null,
): boolean => !CANVAS_KINDS.has(kind) || capture !== null;
