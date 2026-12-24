import { withinExportLimit } from '@/shared/export/lib/export-limit';

/** 브라우저가 만들 수 있는 캔버스 한 변 · 넓이 한도(px). 넘으면 빈 그림이 된다 */
const MAX_CANVAS_SIDE = 16_384;
const MAX_CANVAS_AREA = 67_108_864;
const PNG_TYPE = 'image/png';

/** 그림 크기(width × height)를 wanted 배율로 그리되 캔버스 한도 안에 들도록 줄인 배율 */
export function canvasScale(
  width: number,
  height: number,
  wanted: number,
): number {
  if (width <= 0 || height <= 0) {
    return wanted;
  }
  return Math.min(
    wanted,
    MAX_CANVAS_SIDE / width,
    MAX_CANVAS_SIDE / height,
    Math.sqrt(MAX_CANVAS_AREA / (width * height)),
  );
}

/** 캔버스 → PNG 파일. 못 바꾸면 던진다 */
export function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return withinExportLimit(
    () =>
      new Promise((resolve, reject) =>
        canvas.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error('PNG로 바꾸지 못했다')),
          PNG_TYPE,
        ),
      ),
  );
}
