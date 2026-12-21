import { Module } from '@nestjs/common';
import { QaTcLiveConnection } from '@/collab/qa-tc-live-connection.ts';
import { CollabDependencies } from '@/collab/collab-dependencies.ts';
import { CollabReplacements } from '@/collab/collab-replacements.ts';
import { CollabRevocations } from '@/collab/collab-revocations.ts';
import { CollabServer } from '@/collab/collab.server.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { QaCaseModule } from '@/modules/qa-case/qa-case.module.ts';

@Module({
  imports: [DocumentModule, QaCaseModule],
  providers: [
    CollabDependencies,
    CollabServer,
    CollabRevocations,
    CollabReplacements,
    QaTcLiveConnection,
  ],
  exports: [CollabServer],
})
export class CollabModule {}
