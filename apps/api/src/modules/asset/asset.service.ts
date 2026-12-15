import { Inject, Injectable } from '@nestjs/common';
import {
  type Asset,
  type AssetDownload,
  type AssetUpload,
  type CreateAssetInput,
  rejectAssetImage,
} from '@polaris/schema';
import { Database } from '@/infra/prisma/index.ts';
import { OBJECT_STORAGE, type ObjectStorage } from '@/infra/storage/index.ts';
import {
  ASSET_REJECTIONS,
  assetNotFound,
  assetUnverified,
  s3KeyOf,
  storedBytesMatch,
} from '@/modules/asset/asset-files.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 프로젝트 파일: 팀원만 presigned PUT으로 올리고 presigned GET으로 받는다 */
@Injectable()
export class AssetService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly storage: ObjectStorage;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(OBJECT_STORAGE) storage: ObjectStorage,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.storage = storage;
  }

  async createUpload(
    userId: string,
    ws: string,
    projectKey: string,
    input: CreateAssetInput,
  ): Promise<AssetUpload> {
    const rejection = rejectAssetImage(input);
    if (rejection) {
      throw ASSET_REJECTIONS[rejection]();
    }
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const asset = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const created = await tx.asset.create({
          data: {
            workspaceId: actor.workspaceId,
            projectId: project.id,
            s3Key: '',
            mime: input.mime,
            size: input.size,
            sha256: input.sha256,
          },
        });
        return tx.asset.update({
          where: { id: created.id },
          data: { s3Key: s3KeyOf(created) },
        });
      });
    const upload = await this.storage.presignUpload({
      key: asset.s3Key,
      contentType: asset.mime,
      contentLength: asset.size,
    });
    return {
      asset: { id: asset.id, mime: asset.mime, size: asset.size },
      url: upload.url,
      method: 'PUT',
      headers: upload.headers,
      expiresAt: upload.expiresAt.toISOString(),
    };
  }

  /**
   * 업로드 완료 확인(W03 브리핑 결정 8): S3 객체의 크기 · sha256이 업로드 요청과 같을 때만 확인 표시를 남긴다.
   * 확인을 통과한 자산만 문서에 넣고 document_asset으로 투영한다
   */
  async complete(
    userId: string,
    ws: string,
    projectKey: string,
    assetId: string,
  ): Promise<Asset> {
    const { workspaceId, asset } = await this.findAsset(
      userId,
      ws,
      projectKey,
      assetId,
    );
    const toAsset = (): Asset => ({
      id: asset.id,
      mime: asset.mime,
      size: asset.size,
    });
    if (asset.verifiedAt) {
      return toAsset();
    }
    if (!storedBytesMatch(await this.storage.readObject(asset.s3Key), asset)) {
      throw assetUnverified();
    }
    await this.db.tenant(workspaceId).asset.update({
      where: { id: asset.id },
      data: { verifiedAt: new Date() },
    });
    return toAsset();
  }

  async createDownload(
    userId: string,
    ws: string,
    projectKey: string,
    assetId: string,
  ): Promise<AssetDownload> {
    const { asset } = await this.findAsset(userId, ws, projectKey, assetId);
    const download = await this.storage.presignDownload(asset.s3Key);
    return {
      url: download.url,
      expiresAt: download.expiresAt.toISOString(),
    };
  }

  private async findAsset(
    userId: string,
    ws: string,
    projectKey: string,
    assetId: string,
  ) {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const asset = await this.db.tenant(actor.workspaceId).asset.findFirst({
      where: { id: assetId, projectId: project.id },
    });
    if (!asset) {
      throw assetNotFound();
    }
    return { workspaceId: actor.workspaceId, asset };
  }
}
