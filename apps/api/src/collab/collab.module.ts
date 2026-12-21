import { Module } from '@nestjs/common';
import { CollabReplacements } from '@/collab/collab-replacements.ts';
import { CollabRevocations } from '@/collab/collab-revocations.ts';
import { CollabServer } from '@/collab/collab.server.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';

@Module({
  imports: [DocumentModule],
  providers: [CollabServer, CollabRevocations, CollabReplacements],
  exports: [CollabServer],
})
export class CollabModule {}
