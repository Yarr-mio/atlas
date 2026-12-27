import { z } from 'zod';
import { createZodDto } from '@/common/validation/zod-dto.ts';

/** GitHub가 돌려보낼 때 싣는 값. installation_id는 꾸며 넣을 수 있어 받지 않는다 */
const SetupQuery = z.object({
  state: z.string().optional(),
  setup_action: z.string().optional(),
});
const CallbackQuery = z.object({
  state: z.string().optional(),
  code: z.string().optional(),
});

export class GitHubSetupQueryDto extends createZodDto(SetupQuery) {}
export class GitHubCallbackQueryDto extends createZodDto(CallbackQuery) {}
