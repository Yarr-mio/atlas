import { ApiItemType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { addApiEndpoint, addApiErrorCode } from './api-spec-commands.ts';
import { diffSpecNodes } from './api-spec-diff.ts';
import { selectApiSpec } from './api-spec-view.ts';
import { newDoc } from './fixed-doc-test-fixture.ts';
import { writeOpenApi } from './openapi-write.ts';

/** 고른 값마다 목록 전체를 훑으면 CPU 20초를 넘는 수 */
const MANY = 100_000;
const CPU_LIMIT_US = 5_000_000;
const values = Array.from({ length: MANY }, (_, n) => `t${n}`);

function cpuOf(run: () => void): number {
  const start = process.cpuUsage();
  run();
  const { user, system } = process.cpuUsage(start);
  return user + system;
}

describe('태그 · 에러 코드를 아주 많이 고른 엔드포인트', () => {
  it('견주기가 개수의 제곱만큼 걸리지 않는다', () => {
    const node = (tags: readonly string[]) => ({
      type: ApiItemType.enum.endpoint,
      key: 'GET /a',
      cells: {},
      members: { 'tag:': tags },
    });
    const before = { ...node(values.slice(1)), id: 'a' };
    const after = node(values.slice(0, -1));
    const cpu = cpuOf(() => {
      expect(diffSpecNodes([before], [after])).toMatchObject([
        {
          members: [
            { value: values[0], on: true },
            { value: values.at(-1), on: false },
          ],
        },
      ]);
    });
    expect(cpu).toBeLessThan(CPU_LIMIT_US);
  });

  it('내보내기가 개수의 제곱만큼 걸리지 않고, 에러 코드 표의 순서로 적는다', () => {
    const doc = newDoc();
    addApiEndpoint(doc, { method: 'get', path: '/a' });
    addApiErrorCode(doc, { code: 'E', httpStatus: 400 });
    const spec = selectApiSpec(doc);
    const errorCodes = spec.errorCodes.flatMap((error) =>
      values.map((id) => ({ ...error, id, code: id })),
    );
    const endpoints = spec.endpoints.map((endpoint) => ({
      ...endpoint,
      errors: values.toReversed(),
    }));
    const cpu = cpuOf(() => {
      const file = writeOpenApi({ ...spec, endpoints, errorCodes }, 'a');
      expect(file).toHaveProperty(
        ['paths', '/a', 'get', 'x-polaris-errors'],
        values,
      );
    });
    expect(cpu).toBeLessThan(CPU_LIMIT_US);
  });
});
