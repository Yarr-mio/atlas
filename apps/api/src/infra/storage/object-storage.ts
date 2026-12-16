/** 브라우저가 S3에 바로 보낼 서명된 요청 */
export interface PresignedRequest {
  url: string;
  /** 서명에 들어간 헤더. 보낼 때 그대로 싣는다 */
  headers: Record<string, string>;
  expiresAt: Date;
  /** 서명 유효 시간(초) */
  expiresIn: number;
}

/** 올릴 객체. 크기 · 형식은 서명에 넣어 S3가 다르면 거절한다 */
export interface UploadTarget {
  key: string;
  contentType: string;
  contentLength: number;
}

/** presigned URL 발급 (S-10). 테스트에서는 MinIO로 실제 발급한다 */
export interface ObjectStorage {
  presignUpload(target: UploadTarget): Promise<PresignedRequest>;
  presignDownload(key: string): Promise<PresignedRequest>;
  /** 올라간 객체의 바이트(업로드 완료 확인). 없으면 null */
  readObject(key: string): Promise<Uint8Array | null>;
  /** 저장소 안에서 객체를 새 키로 복사한다(다른 프로젝트로 붙인 이미지). 원본이 없으면 false */
  copyObject(sourceKey: string, targetKey: string): Promise<boolean>;
}

export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
