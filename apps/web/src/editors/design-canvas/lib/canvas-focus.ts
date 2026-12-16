/** 다른 화면(스토리보드)에서 디자인 캔버스로 넘어올 때 할 일 */
export const CanvasFocusKind = {
  /** 그 화면 프레임을 골라 보여 준다(SB-4 ↗) */
  Screen: 'screen',
  /** 그 디스크립션 핀을 골라 보여 준다(SB-5) */
  Pin: 'pin',
  /** 화면 프레임을 골라 패널 화면 디스크립션 절의 새 입력칸에 커서를 둔다(SB-9) */
  Describe: 'describe',
  /** 그 화면 · 요소를 골라 보여 주고 연결 명세를 펼친다(SP-11 흐름 단계에서 열기) */
  Spec: 'spec',
} as const;
export type CanvasFocusKind =
  (typeof CanvasFocusKind)[keyof typeof CanvasFocusKind];

export type CanvasFocus =
  | {
      readonly kind:
        typeof CanvasFocusKind.Screen | typeof CanvasFocusKind.Describe;
      /** 화면(최상위 프레임). 캔버스를 처음 열 때 이 프레임에 맞춘다 */
      readonly frameId: string;
    }
  | {
      readonly kind: typeof CanvasFocusKind.Pin;
      readonly frameId: string;
      readonly descriptionId: string;
    }
  | {
      readonly kind: typeof CanvasFocusKind.Spec;
      /** 고르고 연결 명세를 펼칠 화면 · 요소. 캔버스를 처음 열 때 이 노드에 맞춘다 */
      readonly nodeId: string;
    };

/** 캔버스를 처음 열 때 맞출 노드 */
export function focusNodeOf(focus: CanvasFocus): string {
  return focus.kind === CanvasFocusKind.Spec ? focus.nodeId : focus.frameId;
}
