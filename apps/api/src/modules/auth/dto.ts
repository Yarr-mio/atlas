import { OAuthCallbackQuery, OAuthProviderParam } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class OAuthProviderParamDto extends createZodDto(OAuthProviderParam) {}
export class OAuthCallbackQueryDto extends createZodDto(OAuthCallbackQuery) {}
