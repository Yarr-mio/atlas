/** 다른 화면(스토리보드)에서 디자인 캔버스로 넘어올 때 할 일 */
export const CanvasFocusKind = {
  /** 그 화면 프레임을 골라 보여 준다(SB-4 ↗) */
  Screen: 'screen',
  /** 그 디스크립션 핀을 골라 보여 준다(SB-5) */
  Pin: 'pin',
  /** 화면 프레임을 골라 패널 화면 디스크립션 절의 새 입력칸에 커서를 둔다(SB-9) */
  Describe: 'describe',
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
    };
