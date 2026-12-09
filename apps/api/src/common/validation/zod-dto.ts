import type { z } from 'zod';

/** 전역 ZodValidationPipe가 검증할 스키마를 실은 DTO 클래스 */
export interface ZodDtoClass<T extends z.ZodType = z.ZodType> {
  new (): z.infer<T>;
  readonly schema: T;
}

/** @polaris/schema의 Zod 스키마로 DTO 클래스를 만든다 (R-9). `class XxxDto extends createZodDto(Xxx) {}` */
export function createZodDto<T extends z.ZodType>(schema: T): ZodDtoClass<T> {
  class ZodDto {
    static readonly schema = schema;
  }
  return ZodDto as ZodDtoClass<T>;
}

export function isZodDto(metatype: unknown): metatype is ZodDtoClass {
  return typeof metatype === 'function' && 'schema' in metatype;
}
