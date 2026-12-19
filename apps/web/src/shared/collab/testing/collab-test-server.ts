import { type Extension, Server } from '@hocuspocus/server';
import {
  type CollabSignal,
  CollabSignalType,
  PresenceColor,
} from '@polaris/schema';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    collabUrl: string;
  }
}

/** 연결마다 다른 사람으로 보고 API처럼 presence_self를 보낸다 */
function presenceExtension(): Extension {
  let connections = 0;
  return {
    connected({ connection }) {
      connections += 1;
      const colors = PresenceColor.options;
      const signal: CollabSignal = {
        type: CollabSignalType.enum.presence_self,
        user: {
          id: crypto.randomUUID(),
          name: `팀원${connections}`,
          color:
            colors[connections % colors.length] ?? PresenceColor.enum.green,
        },
      };
      connection.sendStateless(JSON.stringify(signal));
      return Promise.resolve();
    },
  };
}

/** 연결이 보낸 신호를 그 문서의 모든 연결에 보낸다. 테스트가 서버 신호(버전 복원 content_replaced)를 흉내 낸다 */
function statelessRelay(): Extension {
  return {
    onStateless({ document, payload }) {
      document.broadcastStateless(payload);
      return Promise.resolve();
    },
  };
}

/** 브라우저 테스트용 Hocuspocus(인증 · 저장 없음). 웹 훅이 실제 웹소켓 동기화 · 접속자를 쓰는지 확인한다 */
export default async function setup(project: TestProject) {
  const server = new Server({
    port: 0,
    quiet: true,
    stopOnSignals: false,
    extensions: [presenceExtension(), statelessRelay()],
  });
  await server.listen();
  project.provide('collabUrl', `ws://127.0.0.1:${server.address.port}`);
  return () => server.destroy();
}
