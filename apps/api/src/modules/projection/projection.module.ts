import { Module } from '@nestjs/common';
import { DevDocLinkStep } from '@/modules/projection/dev-doc-link.step.ts';
import { FixedDocStep } from '@/modules/projection/fixed-doc.step.ts';
import { ProjectionStep } from '@/modules/projection/projection.step.ts';

@Module({
  providers: [ProjectionStep, FixedDocStep, DevDocLinkStep],
  exports: [ProjectionStep, FixedDocStep, DevDocLinkStep],
})
export class ProjectionModule {}
