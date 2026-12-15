/**
 * 브라우저 테스트의 expect.poll · expect.element · vi.waitFor 기본 기다림(ms).
 * 느린 CI 러너에서 3000px 이미지 줄여 올리기가 2.4초쯤 걸려 기본 1초를 넘었다(결정 12). 그 두 배쯤으로 둔다
 */
export const TEST_WAIT_TIMEOUT_MS = 5_000;
