import {
  CopyObjectCommand,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Env } from '@/common/env/env.ts';
import type {
  ObjectStorage,
  PresignedRequest,
  UploadTarget,
} from '@/infra/storage/object-storage.ts';

/** presigned URL 유효 시간 */
const PRESIGN_TTL_SECONDS = 600;
const MS_PER_SECOND = 1000;
/** 복사 원본이 없을 때 오는 오류 이름(CopyObject는 NoSuchKey 형을 따로 주지 않는다) */
const NO_SUCH_KEY = 'NoSuchKey';
/** 헤더로 남겨 서명에 묶는다(쿼리로 빼면 아무 값이나 보낼 수 있다) */
const SIGNED_UPLOAD_HEADERS = new Set(['content-type', 'content-length']);

export type StorageEnv = Pick<
  Env,
  | 'S3_BUCKET'
  | 'S3_REGION'
  | 'S3_ENDPOINT'
  | 'S3_ACCESS_KEY_ID'
  | 'S3_SECRET_ACCESS_KEY'
>;

function clientConfig(env: StorageEnv): S3ClientConfig {
  const config: S3ClientConfig = {};
  if (env.S3_REGION) {
    config.region = env.S3_REGION;
  }
  if (env.S3_ENDPOINT) {
    config.endpoint = env.S3_ENDPOINT;
    config.forcePathStyle = true;
  }
  if (env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY) {
    config.credentials = {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    };
  }
  return config;
}

function expiresAt(): Date {
  return new Date(Date.now() + PRESIGN_TTL_SECONDS * MS_PER_SECOND);
}

/** AWS S3 · S3 호환 저장소(MinIO)의 presigned PUT · GET */
export class S3Storage implements ObjectStorage {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(env: StorageEnv) {
    this.client = new S3Client(clientConfig(env));
    this.bucket = env.S3_BUCKET;
  }

  async presignUpload(target: UploadTarget): Promise<PresignedRequest> {
    const url = await getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: target.key,
        ContentType: target.contentType,
        ContentLength: target.contentLength,
      }),
      {
        expiresIn: PRESIGN_TTL_SECONDS,
        signableHeaders: SIGNED_UPLOAD_HEADERS,
        unhoistableHeaders: SIGNED_UPLOAD_HEADERS,
      },
    );
    return {
      url,
      headers: { 'content-type': target.contentType },
      expiresAt: expiresAt(),
      expiresIn: PRESIGN_TTL_SECONDS,
    };
  }

  async presignDownload(key: string): Promise<PresignedRequest> {
    const url = await getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: PRESIGN_TTL_SECONDS },
    );
    return {
      url,
      headers: {},
      expiresAt: expiresAt(),
      expiresIn: PRESIGN_TTL_SECONDS,
    };
  }

  async readObject(key: string): Promise<Uint8Array | null> {
    try {
      const object = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return (await object.Body?.transformToByteArray()) ?? null;
    } catch (error) {
      if (error instanceof NoSuchKey) {
        return null;
      }
      throw error;
    }
  }

  async copyObject(sourceKey: string, targetKey: string): Promise<boolean> {
    try {
      await this.client.send(
        new CopyObjectCommand({
          Bucket: this.bucket,
          Key: targetKey,
          CopySource: `${this.bucket}/${sourceKey}`,
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof S3ServiceException && error.name === NO_SUCH_KEY) {
        return false;
      }
      throw error;
    }
  }
}
