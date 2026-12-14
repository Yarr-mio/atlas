import { Module } from '@nestjs/common';
import { EventsController } from '@/events/events.controller.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [EventsController],
})
export class EventsModule {}
