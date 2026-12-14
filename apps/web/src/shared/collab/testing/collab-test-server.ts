import { Server } from '@hocuspocus/server';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    collabUrl: string;
  }
}

/** 브라우저 테스트용 Hocuspocus(인증 · 저장 없음). 웹 훅이 실제 웹소켓 동기화를 쓰는지 확인한다 */
export default async function setup(project: TestProject) {
  const server = new Server({ port: 0, quiet: true, stopOnSignals: false });
  await server.listen();
  project.provide('collabUrl', `ws://127.0.0.1:${server.address.port}`);
  return () => server.destroy();
}
