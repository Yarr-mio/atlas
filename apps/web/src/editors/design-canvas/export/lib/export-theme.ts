import { themeColor } from '@/editors/design-canvas/lib/theme-color';

/**
 * 디자인 속성 칸이 비었을 때 화면 노드가 쓰는 테마 기본값(components/*Node의 클래스와 같다).
 * 캔버스 2D는 CSS 변수를 못 읽어 내보낼 때 한 번 계산한다
 */
export interface ExportTheme {
  /** 프레임 · 도형 채우기(bg-surface · fill-surface) */
  readonly surface: string;
  /** 파일 없는 이미지 자리 바탕(bg-surface-subtle) */
  readonly surfaceSubtle: string;
  /** 프레임 테두리(border-border) */
  readonly border: string;
  /** 도형 선 · 파일 없는 이미지 점선(stroke-border-strong · border-border-strong) */
  readonly borderStrong: string;
  /** 글자 · 직선(text-text) */
  readonly text: string;
  /** 본문 글자(text-body · font-sans) */
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
}

/** 본문 글자 토큰을 쓰는 클래스(global.css body와 같다) */
const BODY_TEXT_CLASS = 'font-sans text-body';

function bodyText(): Pick<
  ExportTheme,
  'fontFamily' | 'fontSize' | 'lineHeight'
> {
  const probe = document.createElement('span');
  probe.className = BODY_TEXT_CLASS;
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const text = {
    fontFamily: style.fontFamily,
    fontSize: parseFloat(style.fontSize),
    lineHeight: parseFloat(style.lineHeight),
  };
  probe.remove();
  return text;
}

export function readExportTheme(): ExportTheme {
  return {
    surface: themeColor('surface'),
    surfaceSubtle: themeColor('surface-subtle'),
    border: themeColor('border'),
    borderStrong: themeColor('border-strong'),
    text: themeColor('text'),
    ...bodyText(),
  };
}
