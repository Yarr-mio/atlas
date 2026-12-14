import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ASSET_TOO_LARGE_MESSAGE,
  ASSET_TYPE_UNSUPPORTED_MESSAGE,
  type AssetDownload,
  type AssetImageRejection,
  type AssetUpload,
  type CreateAssetInput,
  ErrorCode,
  rejectAssetImage,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { Database } from '@/infra/prisma/index.ts';
import { OBJECT_STORAGE, type ObjectStorage } from '@/infra/storage/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 저장 구조 S-10 */
function s3KeyOf(asset: {
  workspaceId: string;
  projectId: string;
  id: string;
}): string {
  return `${asset.workspaceId}/${asset.projectId}/${asset.id}`;
}

const REJECTIONS: Record<AssetImageRejection, () => AppError> = {
  type_unsupported: () =>
    new AppError(
      ErrorCode.AssetTypeUnsupported,
      HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      ASSET_TYPE_UNSUPPORTED_MESSAGE,
    ),
  too_large: () =>
    new AppError(
      ErrorCode.AssetTooLarge,
      HttpStatus.PAYLOAD_TOO_LARGE,
      ASSET_TOO_LARGE_MESSAGE,
    ),
};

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
      throw REJECTIONS[rejection]();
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

  async createDownload(
    userId: string,
    ws: string,
    projectKey: string,
    assetId: string,
  ): Promise<AssetDownload> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    const asset = await this.db.tenant(actor.workspaceId).asset.findFirst({
      where: { id: assetId, projectId: project.id },
    });
    if (!asset) {
      throw new AppError(
        ErrorCode.RequestNotFound,
        HttpStatus.NOT_FOUND,
        '파일을 찾을 수 없습니다.',
      );
    }
    const download = await this.storage.presignDownload(asset.s3Key);
    return {
      url: download.url,
      expiresAt: download.expiresAt.toISOString(),
    };
  }
}
