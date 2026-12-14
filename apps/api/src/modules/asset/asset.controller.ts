import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AssetDownload, AssetUpload } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { AssetService } from '@/modules/asset/asset.service.ts';
import {
  AssetParamDto,
  AssetProjectParamDto,
  CreateAssetDto,
} from '@/modules/asset/dto.ts';

/** 프로젝트 파일 업로드 · 다운로드 주소 (S-10) */
@Controller('workspaces/:ws/projects/:projectKey/assets')
@UseGuards(SessionGuard)
export class AssetController {
  private readonly assets: AssetService;

  constructor(@Inject(AssetService) assets: AssetService) {
    this.assets = assets;
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: AssetProjectParamDto,
    @Body() body: CreateAssetDto,
  ): Promise<AssetUpload> {
    return this.assets.createUpload(
      session.userId,
      params.ws,
      params.projectKey,
      body,
    );
  }

  @Get(':assetId')
  download(
    @CurrentSession() session: ActiveSession,
    @Param() params: AssetParamDto,
  ): Promise<AssetDownload> {
    return this.assets.createDownload(
      session.userId,
      params.ws,
      params.projectKey,
      params.assetId,
    );
  }
}
