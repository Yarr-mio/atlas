import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  Asset,
  AssetDownload,
  AssetUpload,
  CopiedAssets,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { AssetCopyService } from '@/modules/asset/asset-copy.service.ts';
import { AssetService } from '@/modules/asset/asset.service.ts';
import {
  AssetParamDto,
  AssetProjectParamDto,
  CopyAssetsDto,
  CreateAssetDto,
} from '@/modules/asset/dto.ts';

/** 프로젝트 파일 업로드 · 다운로드 주소 (S-10) */
@Controller('workspaces/:ws/projects/:projectKey/assets')
@UseGuards(SessionGuard)
export class AssetController {
  private readonly assets: AssetService;
  private readonly copies: AssetCopyService;

  constructor(
    @Inject(AssetService) assets: AssetService,
    @Inject(AssetCopyService) copies: AssetCopyService,
  ) {
    this.assets = assets;
    this.copies = copies;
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

  /** 같은 팀 다른 프로젝트의 파일을 이 프로젝트로 복사한다(다른 프로젝트에 붙인 이미지). 원본 id → 새 id */
  @Post('copy')
  @HttpCode(HttpStatus.OK)
  copy(
    @CurrentSession() session: ActiveSession,
    @Param() params: AssetProjectParamDto,
    @Body() body: CopyAssetsDto,
  ): Promise<CopiedAssets> {
    return this.copies.copy(session.userId, params.ws, params.projectKey, body);
  }

  /** 업로드가 끝나면 부른다. 서버가 S3 객체의 크기 · 해시를 확인한다 */
  @Post(':assetId/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentSession() session: ActiveSession,
    @Param() params: AssetParamDto,
  ): Promise<Asset> {
    return this.assets.complete(
      session.userId,
      params.ws,
      params.projectKey,
      params.assetId,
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
