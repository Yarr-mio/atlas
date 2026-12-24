import { afterEach, describe, expect, it, vi } from 'vitest';
import { captureElement } from '@/shared/export/lib/capture-element';
import {
  EXPORT_LIMIT_MS,
  receiveFile,
  whileReceiving,
} from '@/shared/export/lib/export-limit';
import { loadAssetImages } from '@/shared/export/lib/load-asset-images';
import { holdExportLimits } from '@/shared/testing/stuck-fonts';

const ALMOST_LIMIT_MS = EXPORT_LIMIT_MS - 1;
const BOX = { width: 40, height: 20 };
const STUCK = '/stuck';
/** 끝난 Promise의 결과 종류 */
const FULFILLED = 'fulfilled';
const never = () => new Promise<never>(() => undefined);

async function pngFile(): Promise<Blob> {
  const canvas = new OffscreenCanvas(BOX.width, BOX.height);
  canvas.getContext('2d')!.fillRect(0, 0, BOX.width, BOX.height);
  return canvas.convertToBlob({ type: 'image/png' });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('내보내기 한도', () => {
  it('응답이 이어지면 한도보다 오래 걸려도 기다리고, 아무것도 오지 않으면 던지고 끊는다', async () => {
    vi.useFakeTimers();
    let ended = '';
    const received = whileReceiving(async ({ progress, signal }) => {
      signal.addEventListener('abort', () => (ended = 'aborted'));
      for (let part = 0; part < 3; part += 1) {
        await new Promise((resolve) => setTimeout(resolve, ALMOST_LIMIT_MS));
        progress();
      }
      return 'file';
    });
    await vi.advanceTimersByTimeAsync(ALMOST_LIMIT_MS * 3);
    await expect(received).resolves.toBe('file');
    expect(ended).toBe('');
    expect(vi.getTimerCount()).toBe(0);

    const stuck = whileReceiving(({ signal }) => {
      signal.addEventListener('abort', () => (ended = 'aborted'));
      return never();
    });
    const failed = expect(stuck).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(EXPORT_LIMIT_MS);
    await failed;
    expect(ended).toBe('aborted');
  });

  it('파일 조각이 올 때마다 응답이 온 것으로 친다', async () => {
    const parts = ['a', 'b', 'c'];
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        const part = parts.shift();
        if (part === undefined) {
          controller.close();
          return;
        }
        controller.enqueue(new TextEncoder().encode(part));
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body));
    const progress = vi.fn();
    const { signal } = new AbortController();
    const file = await receiveFile('/file', { signal, progress });
    expect(await file.text()).toBe('abc');
    expect(progress).toHaveBeenCalledTimes(4);
  });

  it('이미지 하나가 응답하지 않아도 받은 이미지는 넣는다', async () => {
    const png = await pngFile();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      url === STUCK ? never() : Promise.resolve(new Response(png)),
    );
    const limits = holdExportLimits();
    const files = vi.spyOn(Response.prototype, 'blob');
    const converted: string[] = [];
    try {
      const loading = loadAssetImages(
        ['/a', STUCK, '/b'],
        (id) => Promise.resolve(id),
        ({ width, height }) => {
          converted.push('image');
          return { width, height };
        },
      );
      await vi.waitFor(() =>
        expect(
          files.mock.settledResults.filter(({ type }) => type === FULFILLED),
        ).toHaveLength(2),
      );
      // 그림으로 바꾸는 일은 받기가 끝난 뒤 한도 밖에서 한다
      expect(converted).toEqual([]);
      limits.expire();
      expect(await loading).toEqual(
        new Map([
          ['/a', BOX],
          ['/b', BOX],
        ]),
      );
    } finally {
      limits.restore();
    }
  });

  it('그리는 시간에는 한도를 두지 않는다', async () => {
    const element = document.createElement('div');
    element.append(document.createElement('p'));
    document.body.append(element);
    const limits = holdExportLimits();
    const waitingWhileDrawing: number[] = [];
    try {
      await captureElement(element, {
        ...BOX,
        filter: () => {
          waitingWhileDrawing.push(limits.waiting());
          return true;
        },
      });
      expect(waitingWhileDrawing).not.toEqual([]);
      expect(new Set(waitingWhileDrawing)).toEqual(new Set([0]));
    } finally {
      limits.restore();
      element.remove();
    }
  });
});
