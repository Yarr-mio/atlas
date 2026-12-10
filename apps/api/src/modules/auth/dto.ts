import {
  OAuthCallbackQuery,
  OAuthProviderParam,
  SendEmailCodeInput,
  VerifyEmailCodeInput,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class OAuthProviderParamDto extends createZodDto(OAuthProviderParam) {}
export class OAuthCallbackQueryDto extends createZodDto(OAuthCallbackQuery) {}
export class SendEmailCodeDto extends createZodDto(SendEmailCodeInput) {}
export class VerifyEmailCodeDto extends createZodDto(VerifyEmailCodeInput) {}
