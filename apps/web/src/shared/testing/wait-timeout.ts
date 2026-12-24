/**
 * 브라우저 테스트의 expect.poll · expect.element · vi.waitFor 기본 기다림(ms).
 * 느린 CI 러너에서 3000px 이미지 줄여 올리기가 2.4초쯤 걸려 기본 1초를 넘었다(결정 12). 그 두 배쯤으로 둔다
 */
export const TEST_WAIT_TIMEOUT_MS = 5_000;

/**
 * 캔버스를 그림으로 담거나 파일을 만들어 내려받는 것을 기다리는 시간(ms).
 * 브라우저의 PNG 변환(canvas.toBlob)이 바쁘지 않을 때도 가끔 6.7초 걸린다. 그 세 배인 20초도 넘으면 멈춘 것으로 본다
 */
export const FILE_EXPORT_WAIT_MS = 20_000;
/** 파일을 내보내는 테스트 하나의 제한 시간(ms). 여러 번 기다려도 FILE_EXPORT_WAIT_MS가 먼저 걸린다 */
export const FILE_EXPORT_TEST_MS = 60_000;
