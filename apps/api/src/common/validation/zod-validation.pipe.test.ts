import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createZodDto } from '@/common/validation/zod-dto.ts';
import { ZodValidationPipe } from '@/common/validation/zod-validation.pipe.ts';

class SampleDto extends createZodDto(z.object({ count: z.coerce.number() })) {}

const pipe = new ZodValidationPipe();

describe('ZodValidationPipe', () => {
  it('DTO 스키마로 변환한 값을 돌려준다', () => {
    const out = pipe.transform(
      { count: '3' },
      { type: 'query', metatype: SampleDto },
    );
    expect(out).toEqual({ count: 3 });
  });

  it('틀린 값은 request.invalid와 필드 경로를 준다', () => {
    expect(() =>
      pipe.transform({ count: 'x' }, { type: 'query', metatype: SampleDto }),
    ).toThrow(
      expect.objectContaining({
        code: 'request.invalid',
        extensions: { errors: [expect.objectContaining({ path: 'count' })] },
      }),
    );
  });

  it('DTO가 아닌 타입은 그대로 둔다', () => {
    expect(pipe.transform('a', { type: 'body', metatype: String })).toBe('a');
  });
});
