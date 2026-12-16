/** 파일 이름에 못 쓰는 글자 */
const UNSAFE_NAME = /[\\/:*?"<>|]/g;
const SAFE_CHAR = '_';
/** 내려받기가 주소를 읽은 뒤에 푼다(ms) */
const REVOKE_DELAY = 1000;

/** 노드 이름 → 내려받을 파일 이름. 비었으면 fallback */
export function fileNameOf(name: string, fallback: string, ext: string) {
  const base = name.trim().replace(UNSAFE_NAME, SAFE_CHAR) || fallback;
  return `${base}.${ext}`;
}

/** 파일을 내려받게 한다(임시 주소 → a[download] 누르기 → 주소 풀기) */
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY);
}
