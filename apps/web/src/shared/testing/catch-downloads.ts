import { vi } from 'vitest';

/** 내려받기(a[download] 누르기)를 가로채 파일 이름을 남긴다 */
export function catchDownloadNames(): string[] {
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return names;
}
