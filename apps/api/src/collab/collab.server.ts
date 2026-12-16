import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Server } from '@hocuspocus/server';
import { COLLAB_MAX_MESSAGE_BYTES, COLLAB_PATH } from '@polaris/schema';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import { collabHooks } from '@/collab/collab-hooks.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';
import { DocumentAccessService } from '@/modules/document/document-access.service.ts';
import { DocumentContentService } from '@/modules/document/document-content.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';

const UPGRADE = 'upgrade';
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
  private readonly adapterHost: HttpAdapterHost;
  private detach = (): void => {};

  constructor(
    @Inject(HttpAdapterHost) adapterHost: HttpAdapterHost,
    @Inject(DocumentAccessService) access: DocumentAccessService,
    @Inject(DocumentContentService) content: DocumentContentService,
    @Inject(DocumentStoreService) store: DocumentStoreService,
  ) {
    this.adapterHost = adapterHost;
    this.server = new Server<CollabContext>({
      quiet: true,
      stopOnSignals: false,
      websocketOptions: { maxPayload: COLLAB_MAX_MESSAGE_BYTES },
      extensions: [collabHooks({ access, content, store })],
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

  /** 업그레이드 리스너를 떼고, 열린 연결을 닫고 남은 저장을 끝낸다 */
  async onModuleDestroy(): Promise<void> {
    this.detach();
    await this.server.destroy();
  }

  private readonly upgrade = (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ): void => {
    if (isCollabPath(request)) {
      this.server.httpServer.emit(UPGRADE, request, socket, head);
      return;
    }
    socket.end(NOT_FOUND_RESPONSE);
  };
}
