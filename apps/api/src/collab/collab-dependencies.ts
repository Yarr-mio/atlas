import { Inject, Injectable } from '@nestjs/common';
import { HttpAdapterHost, ModuleRef } from '@nestjs/core';
import { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';

/** 협업 서버가 쓰는 일반 문서 서비스 묶음 */
@Injectable()
export class CollabDependencies {
  readonly adapterHost: HttpAdapterHost;
  readonly moduleRef: ModuleRef;
  readonly access: DocumentAccessService;
  readonly content: DocumentContentService;
  readonly store: DocumentStoreService;

  constructor(
    @Inject(HttpAdapterHost) adapterHost: HttpAdapterHost,
    @Inject(ModuleRef) moduleRef: ModuleRef,
    @Inject(DocumentAccessService) access: DocumentAccessService,
    @Inject(DocumentContentService) content: DocumentContentService,
  ) {
    this.adapterHost = adapterHost;
    this.moduleRef = moduleRef;
    this.access = access;
    this.content = content;
    this.store = moduleRef.get(DocumentStoreService, { strict: false });
  }
}
