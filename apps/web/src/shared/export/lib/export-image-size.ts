import type { ExportImage } from '@/shared/export/lib/export-images';

/** 못 읽은 이미지 자리에 넣는 글자 */
export const IMAGE_PLACEHOLDER_TEXT = '이미지를 읽지 못했습니다';

/** 넣을 너비(px): 문서에 정한 너비, 없으면 그림 너비. 쪽 폭(maxWidth)을 넘지 않는다 */
export function exportImageWidth(
  block: { readonly width?: number },
  image: Pick<ExportImage, 'width'>,
  maxWidth: number,
): number {
  return Math.round(Math.min(block.width ?? image.width, maxWidth));
}

/** 너비에 맞춘 높이(px, 그림 비율 그대로) */
export function exportImageHeight(
  image: Pick<ExportImage, 'width' | 'height'>,
  width: number,
): number {
  return image.width > 0 ? Math.round((width * image.height) / image.width) : 0;
}
