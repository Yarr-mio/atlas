import { ScreenNodeType } from '@polaris/schema';

/** 도구 모음 도구(CV-1). 번호 핀 · 댓글은 자리만 꺼 둔다(W07-01 · W10) */
export const DesignTool = {
  Select: 'select',
  Hand: 'hand',
  Frame: 'frame',
  Rectangle: 'rectangle',
  Ellipse: 'ellipse',
  Diamond: 'diamond',
  Line: 'line',
  Arrow: 'arrow',
  Freehand: 'freehand',
  Text: 'text',
  Pin: 'pin',
  Image: 'image',
  Comment: 'comment',
} as const;
export type DesignTool = (typeof DesignTool)[keyof typeof DesignTool];

/** 끌어 그리는 도구 → 만드는 노드 종류 */
export const DRAW_NODE_TYPE = {
  [DesignTool.Rectangle]: ScreenNodeType.enum.rectangle,
  [DesignTool.Ellipse]: ScreenNodeType.enum.ellipse,
  [DesignTool.Diamond]: ScreenNodeType.enum.diamond,
  [DesignTool.Line]: ScreenNodeType.enum.line,
  [DesignTool.Arrow]: ScreenNodeType.enum.arrow,
  [DesignTool.Freehand]: ScreenNodeType.enum.freehand,
} as const;
export type DrawTool = keyof typeof DRAW_NODE_TYPE;

/** `도형` 메뉴 안 도구(순서대로) */
export const SHAPE_TOOLS: readonly DrawTool[] = [
  DesignTool.Rectangle,
  DesignTool.Ellipse,
  DesignTool.Diamond,
  DesignTool.Line,
  DesignTool.Arrow,
];

/** 자리만 둔 도구 */
export const DISABLED_TOOLS: ReadonlySet<DesignTool> = new Set([
  DesignTool.Pin,
  DesignTool.Comment,
]);

export const TOOL_LABEL: Readonly<Record<DesignTool, string>> = {
  select: '선택',
  hand: '손',
  frame: '프레임',
  rectangle: '사각형',
  ellipse: '타원',
  diamond: '마름모',
  line: '직선',
  arrow: '화살표',
  freehand: '자유선',
  text: '텍스트',
  pin: '번호 핀',
  image: '이미지',
  comment: '댓글',
};

/** 단축키(CV-1). 화살표는 Shift+L도 된다. 손은 Space를 누르는 동안에도 */
export const TOOL_SHORTCUT: Readonly<Partial<Record<DesignTool, string>>> = {
  select: 'V',
  hand: 'H',
  frame: 'F',
  rectangle: 'R',
  ellipse: 'O',
  diamond: 'D',
  line: 'L',
  arrow: 'A',
  freehand: 'P',
  text: 'T',
  pin: 'N',
  comment: 'C',
};

export function isDrawTool(tool: DesignTool): tool is DrawTool {
  return tool in DRAW_NODE_TYPE;
}

export interface FramePreset {
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

/** 프레임 크기 목록(CV-2 · CV+1) */
export const FRAME_PRESETS: readonly FramePreset[] = [
  { label: '모바일 S', width: 360, height: 800 },
  { label: '모바일', width: 390, height: 844 },
  { label: '태블릿', width: 768, height: 1024 },
  { label: '데스크톱', width: 1440, height: 900 },
];

export const frameSizeText = (preset: FramePreset) =>
  `${preset.label} · ${preset.width} × ${preset.height}`;
