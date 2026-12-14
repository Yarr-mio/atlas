import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';

const BUCKET_PREFIX = 'polaris-test';

/** startAuthApp에 넘기는 S3 설정 (S3_* 환경 변수) */
export type StorageSettings = Record<
  | 'S3_BUCKET'
  | 'S3_REGION'
  | 'S3_ENDPOINT'
  | 'S3_ACCESS_KEY_ID'
  | 'S3_SECRET_ACCESS_KEY',
  string
>;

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

/** 공유 S3 컨테이너에 테스트 파일 전용 버킷을 만든다 (globalSetup 필요) */
export async function startTestStorage(): Promise<StorageSettings> {
  const settings: StorageSettings = {
    ...inject('testS3'),
    S3_BUCKET: `${BUCKET_PREFIX}-${randomUUID()}`,
  };
  await createBucket(settings);
  return settings;
}
