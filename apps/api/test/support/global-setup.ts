import type { TestProject } from 'vitest/node';
import {
  startPostgresContainer,
  type TestPostgres,
} from './postgres-container.ts';
import { startStorageContainer, type TestS3 } from './storage-container.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    testPostgres: TestPostgres;
    testS3: TestS3;
  }
}

/** 통합 테스트 컨테이너를 실행 전체에서 한 번만 띄우고, 끝나면 내린다 */
export default async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  const [postgres, storage] = await Promise.all([
    startPostgresContainer(),
    startStorageContainer(),
  ]);
  project.provide('testPostgres', postgres.postgres);
  project.provide('testS3', storage.s3);
  return async () => {
    await Promise.all([postgres.stop(), storage.stop()]);
  };
}
