import { Module } from '@nestjs/common';
import { AssetController } from '@/modules/asset/asset.controller.ts';
import { AssetService } from '@/modules/asset/asset.service.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [AssetController],
  providers: [AssetService],
})
export class AssetModule {}
