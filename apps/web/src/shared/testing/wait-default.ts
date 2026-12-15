import { vi } from 'vitest';
import { TEST_WAIT_TIMEOUT_MS } from '@/shared/testing/wait-timeout';

type WaitForOptions = Exclude<
  Parameters<typeof vi.waitFor>[1],
  number | undefined
>;

const waitFor = vi.waitFor.bind(vi);

/** vi.waitFor는 기본 기다림을 설정으로 바꿀 수 없어(1초 고정) 기본값만 브라우저 테스트 기본으로 바꾼다. 숫자 · timeout을 주면 그대로 */
vi.waitFor = <T>(
  callback: () => T | Promise<T>,
  options?: number | WaitForOptions,
): Promise<T> =>
  waitFor(
    callback,
    typeof options === 'number'
      ? options
      : { timeout: TEST_WAIT_TIMEOUT_MS, ...options },
  );
