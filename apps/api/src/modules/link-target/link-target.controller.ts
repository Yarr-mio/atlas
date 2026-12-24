import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  ContractDocList,
  LinkIncomingList,
  LinkTargetList,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { ContractTargetService } from '@/modules/link-target/contract-target.service.ts';
import {
  LinkTargetLookupDto,
  LinkTargetQueryDto,
} from '@/modules/link-target/dto.ts';
import { LinkTargetService } from '@/modules/link-target/link-target.service.ts';
import { ProjectParamDto } from '@/modules/project/dto.ts';

/** 문서 간 연결 대상 찾기 · 확인 · 들어온 연결(TR-1 · TR-3 · TR-5) */
@Controller('workspaces/:ws/projects/:projectKey/link-targets')
@UseGuards(SessionGuard)
export class LinkTargetController {
  private readonly targets: LinkTargetService;
  private readonly contracts: ContractTargetService;

  constructor(
    @Inject(LinkTargetService) targets: LinkTargetService,
    @Inject(ContractTargetService) contracts: ContractTargetService,
  ) {
    this.targets = targets;
    this.contracts = contracts;
  }

  @Get()
  search(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Query() query: LinkTargetQueryDto,
  ): Promise<LinkTargetList> {
    return this.targets.search(
      session.userId,
      params.ws,
      params.projectKey,
      query,
    );
  }

  /** API 명세의 엔드포인트 · ERD의 테이블(CD-8) */
  @Get('contracts')
  listContracts(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<ContractDocList> {
    return this.contracts.list(session.userId, params);
  }

  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  lookup(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Body() body: LinkTargetLookupDto,
  ): Promise<LinkTargetList> {
    return this.targets.lookup(
      session.userId,
      params.ws,
      params.projectKey,
      body,
    );
  }

  @Post('incoming')
  @HttpCode(HttpStatus.OK)
  incoming(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Body() body: LinkTargetLookupDto,
  ): Promise<LinkIncomingList> {
    return this.targets.incoming(
      session.userId,
      params.ws,
      params.projectKey,
      body,
    );
  }
}
