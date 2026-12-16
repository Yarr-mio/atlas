import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';

export const ASSET_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
export const ASSETS_PATH = '/workspaces/acme/projects/ATLAS/assets';
/** presigned GET 유효 시간(api PRESIGN_TTL_SECONDS와 같다) */
export const DOWNLOAD_TTL_SECONDS = 600;

/** 파일 주소 읽기(AssetDownload) 응답 */
export const downloadBody = (url: string) => ({
  url,
  expiresAt: new Date().toISOString(),
  expiresIn: DOWNLOAD_TTL_SECONDS,
});

/** 이미지 하나(ASSET_ID)의 업로드 시작 · 완료 · 주소 읽기에 답한다. 다른 호출은 빈 답 */
export function replyAssets(call: ApiCall) {
  if (call.path === `${ASSETS_PATH}/${ASSET_ID}/complete`) {
    return { body: { id: ASSET_ID, mime: 'image/png', size: 1 } };
  }
  if (call.path === `${ASSETS_PATH}/${ASSET_ID}`) {
    return { body: downloadBody('http://s3.test/image.png') };
  }
  if (call.method === HttpMethod.Post) {
    return {
      status: 201,
      body: {
        asset: { id: ASSET_ID, mime: 'image/png', size: 1 },
        url: 'http://s3.test/upload',
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        expiresAt: new Date().toISOString(),
      },
    };
  }
  return {};
}
