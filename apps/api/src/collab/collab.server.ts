import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Server } from '@hocuspocus/server';
import { COLLAB_MAX_MESSAGE_BYTES, COLLAB_PATH } from '@polaris/schema';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import { collabHooks } from '@/collab/collab-hooks.ts';
import { unloadDocuments } from '@/collab/unload-documents.ts';
import { withQaTcCollab } from '@/collab/qa-tc-collab-hooks.ts';
import { CollabDependencies } from '@/collab/collab-dependencies.ts';
import { QaTcCollabServices } from '@/modules/qa-case/qa-tc-collab-access.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';

const UPGRADE = 'upgrade';
/** 종료 때 남은 저장을 기다리는 시간. 종료 신호 뒤 강제 종료까지의 흔한 유예(10초)보다 짧게 */
const SHUTDOWN_SAVE_LIMIT_MS = 5_000;
const URL_BASE = 'http://collab.local';
/** 협업 경로가 아닌 업그레이드 요청에 돌려주는 응답 */
const NOT_FOUND_RESPONSE =
  'HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n';

function isCollabPath(request: IncomingMessage): boolean {
  return new URL(request.url ?? '/', URL_BASE).pathname === COLLAB_PATH;
}

/** Hocuspocus를 NestJS와 같은 HTTP 서버의 COLLAB_PATH 웹소켓에 붙인다(ADR-007) */
@Injectable()
export class CollabServer implements OnApplicationBootstrap, OnModuleDestroy {
  /** listen하지 않는다. 업그레이드 요청만 넘겨받아 Hocuspocus의 웹소켓 처리를 그대로 쓴다 */
  private readonly server: Server<CollabContext>;
  private readonly adapterHost: CollabDependencies['adapterHost'];
  private readonly moduleRef: ModuleRef;
  private readonly logger = new Logger(CollabServer.name);
  /** 열린 웹소켓. Hocuspocus는 문서 연결만 닫고 소켓은 두어, 남아 있으면 HTTP 서버가 닫히지 않는다 */
  private readonly sockets = new Set<Duplex>();
  private detach = (): void => {};

  constructor(@Inject(CollabDependencies) dependencies: CollabDependencies) {
    const { adapterHost, moduleRef, access, content, store } = dependencies;
    this.adapterHost = adapterHost;
    this.moduleRef = moduleRef;
    this.server = new Server<CollabContext>({
      quiet: true,
      stopOnSignals: false,
      websocketOptions: { maxPayload: COLLAB_MAX_MESSAGE_BYTES },
      extensions: [
        withQaTcCollab(collabHooks({ access, content, store }), () =>
          this.moduleRef.get(QaTcCollabServices, { strict: false }),
        ),
      ],
    });
  }

  get hocuspocus() {
    return this.server.hocuspocus;
  }

  onApplicationBootstrap(): void {
    const http = this.adapterHost.httpAdapter.getHttpServer() as HttpServer;
    http.on(UPGRADE, this.upgrade);
    this.detach = () => http.off(UPGRADE, this.upgrade);
  }

  /**
   * 업그레이드 리스너를 떼고, 열린 연결을 닫고 남은 저장을 끝낸 뒤 소켓을 닫는다.
   * server.destroy()는 문서가 모두 내려가야 끝나므로, 제한 시간 안에 저장하지 못한 문서가 있으면 기다리지 않고 id만 남긴다
   */
  async onModuleDestroy(): Promise<void> {
    this.detach();
    const destroyed = this.server.destroy();
    const left = await unloadDocuments(this.hocuspocus, SHUTDOWN_SAVE_LIMIT_MS);
    this.sockets.forEach((socket) => socket.destroy());
    if (left.length > 0) {
      this.logger.error(`종료 전에 저장하지 못한 문서: ${left.join(', ')}`);
      return;
    }
    await destroyed;
  }

  private readonly upgrade = (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void => {
    if (isCollabPath(request)) {
      this.sockets.add(socket);
      socket.once('close', () => this.sockets.delete(socket));
      this.server.httpServer.emit(UPGRADE, request, socket, head);
      return;
    }
    socket.end(NOT_FOUND_RESPONSE);
  };
}
