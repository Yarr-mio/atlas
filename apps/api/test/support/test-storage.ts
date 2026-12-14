import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from 'testcontainers';

/** docker-compose.yml과 같은 S3 호환 게이트웨이(서명 검증함) */
const S3_IMAGE = 'versity/versitygw:v1.11.0';
const S3_PORT = 7070;
/** 이미지에 이미 있는 빈 디렉터리. 바로 아래 디렉터리가 버킷이다 */
const DATA_DIR = '/srv';
const BUCKET = 'polaris-test';
const REGION = 'us-east-1';
const ACCESS_KEY_ID = 'polaris-test';
const SECRET_ACCESS_KEY = 'polaris-test-secret';

/** startAuthApp에 넘기는 S3 설정 (S3_* 환경 변수) */
export type StorageSettings = Record<
  | 'S3_BUCKET'
  | 'S3_REGION'
  | 'S3_ENDPOINT'
  | 'S3_ACCESS_KEY_ID'
  | 'S3_SECRET_ACCESS_KEY',
  string
>;

export interface TestStorage {
  settings: StorageSettings;
  stop(): Promise<void>;
}

async function createBucket(settings: StorageSettings): Promise<void> {
  const client = new S3Client({
    region: settings.S3_REGION,
    endpoint: settings.S3_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: settings.S3_ACCESS_KEY_ID,
      secretAccessKey: settings.S3_SECRET_ACCESS_KEY,
    },
  });
  await client.send(new CreateBucketCommand({ Bucket: settings.S3_BUCKET }));
  client.destroy();
}

/** 통합 테스트용 S3 호환 컨테이너를 띄우고 버킷을 만든다 (Docker 필요) */
export async function startTestStorage(): Promise<TestStorage> {
  const container: StartedTestContainer = await new GenericContainer(S3_IMAGE)
    .withEnvironment({
      ROOT_ACCESS_KEY: ACCESS_KEY_ID,
      ROOT_SECRET_KEY: SECRET_ACCESS_KEY,
    })
    .withCommand(['posix', DATA_DIR])
    .withExposedPorts(S3_PORT)
    .withWaitStrategy(Wait.forListeningPorts())
    .start();
  const settings: StorageSettings = {
    S3_BUCKET: BUCKET,
    S3_REGION: REGION,
    S3_ENDPOINT: `http://${container.getHost()}:${container.getMappedPort(S3_PORT)}`,
    S3_ACCESS_KEY_ID: ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY: SECRET_ACCESS_KEY,
  };
  await createBucket(settings);
  return {
    settings,
    async stop() {
      await container.stop();
    },
  };
}
