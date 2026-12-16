const ZOOM_PATTERN = /(\d+)%/;

/** 확대 비율 표시(output) 글자 → 숫자(%). 표시가 없거나 숫자가 없으면 NaN */
export const zoomPercent = (output: Element | null): number =>
  Number(ZOOM_PATTERN.exec(output?.textContent ?? '')?.[1]);
