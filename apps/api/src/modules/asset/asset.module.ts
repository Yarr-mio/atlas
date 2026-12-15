import { Module } from '@nestjs/common';
import { AssetCopyService } from '@/modules/asset/asset-copy.service.ts';
import { AssetController } from '@/modules/asset/asset.controller.ts';
import { AssetService } from '@/modules/asset/asset.service.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [AssetController],
  providers: [AssetService, AssetCopyService],
})
export class AssetModule {}
