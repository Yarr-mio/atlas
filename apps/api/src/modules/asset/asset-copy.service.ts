import { Inject, Injectable } from '@nestjs/common';
import { can } from '@polaris/policy';
import {
  type CopiedAssets,
  type CopyAssetsInput,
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
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

interface SourceAsset {
  id: string;
  workspaceId: string;
  projectId: string;
  s3Key: string;
  mime: string;
  size: number;
  sha256: string;
}

/**
 * 다른 프로젝트의 화면 설계에 붙인 이미지(W06 결정 9 · AC-PE-07): 같은 팀 안 원본 파일을 요청 URL의 프로젝트로
 * 복사해 새 파일을 만든다. 원본 · 대상 프로젝트 모두 편집할 수 있는 팀원만, 하나라도 못 찾으면 아무것도 만들지 않는다
 */
@Injectable()
export class AssetCopyService {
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

  async copy(
    userId: string,
    ws: string,
    projectKey: string,
    input: CopyAssetsInput,
  ): Promise<CopiedAssets> {
    const actor = await this.access.authorize(ws, userId, 'document.edit');
    const target = await this.projects.find(actor, projectKey);
    const sources = await this.findSources(actor, input.sourceAssetIds);
    const copied: CopiedAssets = {};
    for (const source of sources) {
      copied[source.id] =
        source.projectId === target.id
          ? source.id
          : await this.copyOne(actor.workspaceId, target.id, source);
    }
    return copied;
  }

  /**
   * 요청자 팀(테넌트 범위) 안의 완료 확인된 파일 중 살아 있는 프로젝트의 것만. 다른 팀 · 없는 · 확인 전 파일은
   * 가리지 않고 같은 404, 한도(LB-4)를 넘은 파일은 업로드와 같은 거절
   */
  private async findSources(
    actor: WorkspaceActor,
    ids: readonly string[],
  ): Promise<SourceAsset[]> {
    const wanted = [...new Set(ids)];
    const sources = await this.db.tenant(actor.workspaceId).asset.findMany({
      where: {
        id: { in: wanted },
        verifiedAt: { not: null },
        project: { deletedAt: null },
      },
    });
    if (
      sources.length !== wanted.length ||
      !sources.every((source) => can(actor, 'document.edit', source))
    ) {
      throw assetNotFound();
    }
    for (const source of sources) {
      const rejection = rejectAssetImage(source);
      if (rejection) {
        throw ASSET_REJECTIONS[rejection]();
      }
    }
    return sources;
  }

  /** 새 행 → 저장소 안 복사 → 복사본의 크기 · 해시 확인(W03 결정 8)을 통과하면 확인 표시 */
  private async copyOne(
    workspaceId: string,
    projectId: string,
    source: SourceAsset,
  ): Promise<string> {
    const tenant = this.db.tenant(workspaceId);
    const asset = await tenant.$transaction(async (tx) => {
      const created = await tx.asset.create({
        data: {
          workspaceId,
          projectId,
          s3Key: '',
          mime: source.mime,
          size: source.size,
          sha256: source.sha256,
        },
      });
      return tx.asset.update({
        where: { id: created.id },
        data: { s3Key: s3KeyOf(created) },
      });
    });
    const stored =
      (await this.storage.copyObject(source.s3Key, asset.s3Key)) &&
      storedBytesMatch(await this.storage.readObject(asset.s3Key), asset);
    if (!stored) {
      throw assetUnverified();
    }
    await tenant.asset.update({
      where: { id: asset.id },
      data: { verifiedAt: new Date() },
    });
    return asset.id;
  }
}
