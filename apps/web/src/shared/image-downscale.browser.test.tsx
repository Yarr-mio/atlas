import { describe, expect, it } from 'vitest';
import { downscaleImage } from '@/shared/image-downscale';

const MAX_EDGE = 1920;
const WIDE = 3000;
const TALL = 3000;
const SHORT = 150;

async function png(width: number, height: number): Promise<File> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.fillRect(0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new File([blob], 'photo.png', { type: 'image/png' });
}

async function sizeOf(file: File): Promise<[number, number]> {
  const bitmap = await createImageBitmap(file);
  return [bitmap.width, bitmap.height];
}

describe('downscaleImage (PRD-12 · AC-PE-34)', () => {
  it('긴 변 3000px 이미지는 긴 변 1920px로 비율을 지켜 줄인다', async () => {
    const wide = await downscaleImage(await png(WIDE, SHORT), MAX_EDGE);
    expect(await sizeOf(wide)).toEqual([MAX_EDGE, 96]);
    expect(wide.type).toBe('image/png');

    const tall = await downscaleImage(await png(SHORT, TALL), MAX_EDGE);
    expect(await sizeOf(tall)).toEqual([96, MAX_EDGE]);
  });

  it('긴 변이 1920px 이하면 원본을 그대로 둔다', async () => {
    const file = await png(MAX_EDGE, SHORT);
    expect(await downscaleImage(file, MAX_EDGE)).toBe(file);
  });
});
