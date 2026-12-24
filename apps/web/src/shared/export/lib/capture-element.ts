import { canvasScale } from '@/shared/export/lib/canvas-size';
import { embeddedFontCss } from '@/shared/export/lib/font-css';
import type { ExportPage } from '@/shared/export/lib/pdf-pages';
import { withFonts } from '@/shared/export/lib/with-fonts';

/** 글자가 또렷하게 화면 2배로 그린다(캔버스 한도를 넘으면 줄인다) */
const CAPTURE_PIXEL_RATIO = 2;

export interface CaptureOptions {
  readonly width: number;
  readonly height: number;
  /** 그리지 않을 요소면 false */
  readonly filter?: (element: HTMLElement) => boolean;
  /** 미리 읽은 글꼴 CSS(readFontCss). 여러 쪽을 그릴 때 한 번만 읽는다 */
  readonly fontCss?: string;
  /** 그림 안에서 요소에 덮어쓸 스타일(예: 화면 밖으로 옮긴 자리를 0으로) */
  readonly style?: Partial<CSSStyleDeclaration>;
}

/** 요소를 화면에 보이는 모양 그대로 그림으로 그린다. html-to-image는 이때 받는다. 글꼴 응답이 오지 않으면 던진다 */
export async function captureElement(
  element: HTMLElement,
  { width, height, filter, fontCss, style }: CaptureOptions,
): Promise<ExportPage> {
  const [{ toCanvas }, fontEmbedCSS] = await withFonts((receiving) =>
    Promise.all([
      import('html-to-image'),
      fontCss ?? embeddedFontCss(receiving),
    ]),
  );
  const canvas = await toCanvas(element, {
    width,
    height,
    pixelRatio: canvasScale(width, height, CAPTURE_PIXEL_RATIO),
    skipAutoScale: true,
    ...(filter ? { filter } : {}),
    ...(style ? { style } : {}),
    fontEmbedCSS,
  });
  return { canvas, width, height };
}

/** 페이지의 웹 글꼴을 그림에 넣을 CSS로 읽는다 */
export const readFontCss = (): Promise<string> => withFonts(embeddedFontCss);
