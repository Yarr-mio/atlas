import {
  type ArgumentMetadata,
  HttpStatus,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { isZodDto } from '@/common/validation/zod-dto.ts';

const INVALID_DETAIL = '요청 값이 올바르지 않습니다.';

/** createZodDto DTO 타입으로 받은 @Body · @Query · @Param을 검증한다 (R-9) */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (!isZodDto(metadata.metatype)) {
      return value;
    }
    const result = metadata.metatype.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }
    throw new AppError(
      ErrorCode.RequestInvalid,
      HttpStatus.BAD_REQUEST,
      INVALID_DETAIL,
      {
        errors: result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    );
  }
}
