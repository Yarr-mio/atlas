import { Module } from '@nestjs/common';
import { ProjectionStep } from '@/modules/projection/projection.step.ts';

@Module({
  providers: [ProjectionStep],
  exports: [ProjectionStep],
})
export class ProjectionModule {}
