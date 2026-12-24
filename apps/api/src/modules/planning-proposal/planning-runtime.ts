import { Inject, Injectable } from '@nestjs/common';
import { Database } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { DocWriteMutex } from '@/modules/document/doc-write-mutex.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** planning-proposal 서비스용 DB · 권한 · 프로젝트 DI 묶음 */
@Injectable()
export class PlanningScope {
  readonly db: Database;
  readonly access: WorkspaceAccess;
  readonly projects: ProjectService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
  }
}

/** planning-proposal 서비스용 실시간 문서 · 시드 · 직렬화 · SSE DI 묶음 */
@Injectable()
export class PlanningLive {
  readonly live: LiveDocuments;
  readonly seed: DocumentSeedService;
  readonly mutex: DocWriteMutex;
  readonly bus: RealtimeBus;

  constructor(
    @Inject(LiveDocuments) live: LiveDocuments,
    @Inject(DocumentSeedService) seed: DocumentSeedService,
    @Inject(DocWriteMutex) mutex: DocWriteMutex,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.live = live;
    this.seed = seed;
    this.mutex = mutex;
    this.bus = bus;
  }
}
