import { describe, expect, it } from 'vitest';
import { DocWriteMutex } from '@/mcp/core/doc-write-mutex.ts';

describe('DocWriteMutex', () => {
  it('같은 문서 작업은 순서대로 직렬 실행한다', async () => {
    const mutex = new DocWriteMutex();
    const order: string[] = [];

    const first = mutex.run('doc-1', async () => {
      order.push('1-start');
      await new Promise((resolve) => setTimeout(resolve, 20));
      order.push('1-end');
      return 'one';
    });
    const second = mutex.run('doc-1', () => {
      order.push('2-start');
      order.push('2-end');
      return Promise.resolve('two');
    });

    await expect(Promise.all([first, second])).resolves.toEqual(['one', 'two']);
    expect(order).toEqual(['1-start', '1-end', '2-start', '2-end']);
  });

  it('앞선 작업이 실패해도 다음 작업이 이어서 실행된다', async () => {
    const mutex = new DocWriteMutex();

    await expect(
      mutex.run('doc-1', async () => {
        await Promise.resolve();
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    await expect(mutex.run('doc-1', () => Promise.resolve('ok'))).resolves.toBe(
      'ok',
    );
  });

  it('다른 문서 작업은 서로 기다리지 않는다', async () => {
    const mutex = new DocWriteMutex();
    let releaseFirst: () => void = () => undefined;
    const first = mutex.run(
      'doc-1',
      () =>
        new Promise<string>((resolve) => {
          releaseFirst = () => resolve('doc-1');
        }),
    );

    const second = await mutex.run('doc-2', () => Promise.resolve('doc-2'));
    expect(second).toBe('doc-2');
    releaseFirst();
    await expect(first).resolves.toBe('doc-1');
  });
});
