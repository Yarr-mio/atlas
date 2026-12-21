import { Module } from '@nestjs/common';
import { ChangeAuthors } from '@/modules/history/change-authors.ts';
import { HistoryStep } from '@/modules/history/history.step.ts';
import {
  HISTORY_JUDGE,
  recordsHistory,
} from '@/modules/history/records-history.ts';

@Module({
  providers: [
    ChangeAuthors,
    HistoryStep,
    { provide: HISTORY_JUDGE, useValue: recordsHistory },
  ],
  exports: [ChangeAuthors, HistoryStep],
})
export class HistoryModule {}
