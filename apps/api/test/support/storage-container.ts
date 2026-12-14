import { GenericContainer, Wait } from 'testcontainers';
import type { StorageSettings } from './test-storage.ts';

/** docker-compose.yml과 같은 S3 호환 게이트웨이(서명 검증함) */
const S3_IMAGE = 'versity/versitygw:v1.11.0';
const S3_PORT = 7070;
/** 이미지에 이미 있는 빈 디렉터리. 바로 아래 디렉터리가 버킷이다 */
const DATA_DIR = '/srv';
const REGION = 'us-east-1';
const ACCESS_KEY_ID = 'polaris-test';
const SECRET_ACCESS_KEY = 'polaris-test-secret';

/** 테스트 파일이 inject로 받는 공유 S3 설정(버킷은 파일마다 만든다) */
export type TestS3 = Omit<StorageSettings, 'S3_BUCKET'>;

export interface StorageContainer {
  s3: TestS3;
  stop(): Promise<void>;
}

/** 테스트 실행 전체가 함께 쓰는 S3 호환 컨테이너를 띄운다 (Docker 필요) */
export async function startStorageContainer(): Promise<StorageContainer> {
  const container = await new GenericContainer(S3_IMAGE)
    .withEnvironment({
      ROOT_ACCESS_KEY: ACCESS_KEY_ID,
      ROOT_SECRET_KEY: SECRET_ACCESS_KEY,
    })
    .withCommand(['posix', DATA_DIR])
    .withExposedPorts(S3_PORT)
    .withWaitStrategy(Wait.forListeningPorts())
    .start();
  return {
    s3: {
      S3_REGION: REGION,
      S3_ENDPOINT: `http://${container.getHost()}:${container.getMappedPort(S3_PORT)}`,
      S3_ACCESS_KEY_ID: ACCESS_KEY_ID,
      S3_SECRET_ACCESS_KEY: SECRET_ACCESS_KEY,
    },
    async stop() {
      await container.stop();
    },
  };
}
