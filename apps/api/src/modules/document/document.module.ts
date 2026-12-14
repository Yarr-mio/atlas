import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import {
  DOCUMENT_STORE_STEPS,
  NO_STORE_STEPS,
} from '@/modules/document/document-store-steps.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';

@Module({
  imports: [AuthModule],
  providers: [
    DocumentAccessService,
    DocumentContentService,
    DocumentStoreService,
    { provide: DOCUMENT_STORE_STEPS, useValue: NO_STORE_STEPS },
  ],
  exports: [
    DocumentAccessService,
    DocumentContentService,
    DocumentStoreService,
  ],
})
export class DocumentModule {}
