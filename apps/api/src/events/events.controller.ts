import { Controller, Get, Inject, Param, Res, UseGuards } from '@nestjs/common';
import { EventConnection } from '@/events/event-connection.ts';
import { type SseResponse, SseStream } from '@/events/sse-stream.ts';
import { RealtimeBus, RevocationBus } from '@/infra/realtime/index.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { WorkspaceSlugParamDto } from '@/modules/workspace/dto.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 팀 단위 변경 알림 스트림 GET /workspaces/:ws/events (ST-5 · ST-11 ~ ST-14) */
@Controller('workspaces/:ws')
@UseGuards(SessionGuard)
export class EventsController {
  private readonly access: WorkspaceAccess;
  private readonly bus: RealtimeBus;
  private readonly revocations: RevocationBus;

  constructor(
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RealtimeBus) bus: RealtimeBus,
    @Inject(RevocationBus) revocations: RevocationBus,
  ) {
    this.access = access;
    this.bus = bus;
    this.revocations = revocations;
  }

  @Get('events')
  async stream(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Res() response: SseResponse,
  ): Promise<void> {
    const viewer = await this.access.actorFor(params.ws, session.userId);
    const unsubscribes: (() => void)[] = [];
    const stream = new SseStream(response, () =>
      unsubscribes.forEach((unsubscribe) => unsubscribe()),
    );
    const connection = new EventConnection(viewer, session.sessionId, stream);
    unsubscribes.push(
      this.bus.subscribe(viewer.workspaceId, (event) =>
        connection.handle(event),
      ),
      this.revocations.subscribe((revocation) => connection.revoke(revocation)),
    );
  }
}
