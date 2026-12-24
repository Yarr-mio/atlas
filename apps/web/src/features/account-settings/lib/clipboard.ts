export const COPY_FAILED_MESSAGE =
  '클립보드에 복사하지 못했습니다. 직접 선택해 복사해 주세요.';

/** 클립보드 복사를 시도하고, HTTP 환경이나 권한 거부로 실패하면 false를 돌려준다 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
