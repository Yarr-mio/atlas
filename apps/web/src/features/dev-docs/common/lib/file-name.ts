import {
  COMMON_DEV_DOC_FOLDER,
  devDocBaseFileName,
  devDocDate,
} from '@polaris/schema';

const SEPARATOR = ' / ';

/** 새 공통 문서 창의 파일명 미리보기 `공통 / YYYY-MM-DD-<slug>`. 같은 이름이면 서버가 `-2`를 붙인다 */
export function commonFileNamePreview(title: string, now: Date): string {
  return [
    COMMON_DEV_DOC_FOLDER,
    devDocBaseFileName(devDocDate(now), title),
  ].join(SEPARATOR);
}
