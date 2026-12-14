import { Module } from '@nestjs/common';
import { CollabServer } from '@/collab/collab.server.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';

@Module({
  imports: [DocumentModule],
  providers: [CollabServer],
  exports: [CollabServer],
})
export class CollabModule {}
