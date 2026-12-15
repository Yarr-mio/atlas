/** `다시는 묻지 않기`(FL-11)를 이 브라우저에 기억한다 */
const SKIP_KEY = 'polaris.flow.skipDeleteConfirm';
const SKIP = 'true';

export function shouldConfirmDelete(): boolean {
  return localStorage.getItem(SKIP_KEY) !== SKIP;
}

export function stopConfirmingDelete(): void {
  localStorage.setItem(SKIP_KEY, SKIP);
}
