import {
  Controller,
  Get,
  Inject,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { SearchResult } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { SearchQueryDto } from '@/modules/search/dto.ts';
import { SearchService } from '@/modules/search/search.service.ts';
import { WorkspaceSlugParamDto } from '@/modules/workspace/dto.ts';

/** ⌘K 검색 (IA-6) */
@Controller('workspaces/:ws/search')
@UseGuards(SessionGuard)
export class SearchController {
  private readonly searchService: SearchService;

  constructor(@Inject(SearchService) searchService: SearchService) {
    this.searchService = searchService;
  }

  @Get()
  search(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Query() query: SearchQueryDto,
  ): Promise<SearchResult> {
    return this.searchService.search(session.userId, params.ws, query);
  }
}
