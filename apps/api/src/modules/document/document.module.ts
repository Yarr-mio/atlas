import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import {
  DOCUMENT_STORE_STEPS,
  type DocumentStoreSteps,
} from '@/modules/document/document-store-steps.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { ProjectionModule } from '@/modules/projection/projection.module.ts';
import { ProjectionStep } from '@/modules/projection/projection.step.ts';

@Module({
  imports: [AuthModule, ProjectionModule],
  providers: [
    DocumentAccessService,
    DocumentContentService,
    DocumentStoreService,
    {
      provide: DOCUMENT_STORE_STEPS,
      useFactory: (projection: ProjectionStep): DocumentStoreSteps => ({
        projection: [projection],
        history: [],
      }),
      inject: [ProjectionStep],
    },
  ],
  exports: [
    DocumentAccessService,
    DocumentContentService,
    DocumentStoreService,
  ],
})
export class DocumentModule {}
