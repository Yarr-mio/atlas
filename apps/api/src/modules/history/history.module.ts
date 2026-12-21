import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DevDocModule } from '@/modules/dev-doc/dev-doc.module.ts';
import { ChangeAuthors } from '@/modules/history/change-authors.ts';
import { DevDocHistoryController } from '@/modules/history/dev-doc-history.controller.ts';
import { DevDocHistoryService } from '@/modules/history/dev-doc-history.service.ts';
import { HistoryStep } from '@/modules/history/history.step.ts';
import {
  HISTORY_JUDGE,
  recordsHistory,
} from '@/modules/history/records-history.ts';

@Module({
  imports: [AuthModule, DevDocModule],
  controllers: [DevDocHistoryController],
  providers: [
    ChangeAuthors,
    HistoryStep,
    DevDocHistoryService,
    { provide: HISTORY_JUDGE, useValue: recordsHistory },
  ],
  exports: [ChangeAuthors, HistoryStep],
})
export class HistoryModule {}
