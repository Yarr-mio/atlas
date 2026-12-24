import { Module } from '@nestjs/common';
import { Database } from '@/infra/prisma/index.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import {
  DOCUMENT_READ_ACCESS,
  type DocumentReadAccess,
  DocumentReadService,
} from '@/modules/document/document-read.service.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import {
  DOCUMENT_STORE_STEPS,
  type DocumentStoreStep,
  type DocumentStoreSteps,
} from '@/modules/document/document-store-steps.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { ItemLinkRenameStep } from '@/modules/document/item-link-rename.step.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { HistoryModule } from '@/modules/history/history.module.ts';
import { HistoryStep } from '@/modules/history/history.step.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { ProjectionModule } from '@/modules/projection/projection.module.ts';
import { DevDocLinkStep } from '@/modules/projection/dev-doc-link.step.ts';
import { FixedDocStep } from '@/modules/projection/fixed-doc.step.ts';
import { ProjectionStep } from '@/modules/projection/projection.step.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [
    AuthModule,
    WorkspaceModule,
    ProjectModule,
    ProjectionModule,
    HistoryModule,
  ],
  providers: [
    DocumentAccessService,
    DocumentContentService,
    {
      provide: DOCUMENT_READ_ACCESS,
      useFactory: (
        db: Database,
        access: WorkspaceAccess,
        projects: ProjectService,
      ): DocumentReadAccess => ({ db, access, projects }),
      inject: [Database, WorkspaceAccess, ProjectService],
    },
    DocumentReadService,
    DocumentSeedService,
    DocumentStoreService,
    ItemLinkRenameStep,
    LiveDocuments,
    {
      provide: DOCUMENT_STORE_STEPS,
      useFactory: (
        history: HistoryStep,
        ...projection: DocumentStoreStep[]
      ): DocumentStoreSteps => ({ projection, history: [history] }),
      inject: [
        HistoryStep,
        ProjectionStep,
        FixedDocStep,
        DevDocLinkStep,
        ItemLinkRenameStep,
      ],
    },
  ],
  exports: [
    DocumentAccessService,
    DocumentContentService,
    {
      provide: DOCUMENT_READ_ACCESS,
      useFactory: (
        db: Database,
        access: WorkspaceAccess,
        projects: ProjectService,
      ): DocumentReadAccess => ({ db, access, projects }),
      inject: [Database, WorkspaceAccess, ProjectService],
    },
    DocumentReadService,
    DocumentSeedService,
    DocumentStoreService,
    LiveDocuments,
  ],
})
export class DocumentModule {}
