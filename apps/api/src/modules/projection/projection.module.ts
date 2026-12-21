import { Module } from '@nestjs/common';
import { DevDocLinkStep } from '@/modules/projection/dev-doc-link.step.ts';
import { ProjectionStep } from '@/modules/projection/projection.step.ts';

@Module({
  providers: [ProjectionStep, DevDocLinkStep],
  exports: [ProjectionStep, DevDocLinkStep],
})
export class ProjectionModule {}
