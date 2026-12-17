import { SearchQuery } from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class SearchQueryDto extends createZodDto(SearchQuery) {}
