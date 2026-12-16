const HEX_RADIX = 16;
const HEX_DIGITS = 2;
const RGB_CHANNELS = 3;
const CHANNEL_PATTERN = /\d+(?:\.\d+)?/g;

/** 의미 토큰(--color-* 의 * 부분)이 지금 화면에서 계산된 색(rgb 문자열). 캔버스 2D fillStyle에 그대로 쓴다 */
export function themeColor(token: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(--color-${token})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

/** 의미 토큰 → 문서에 쓰는 색(#rrggbb, 디자인 속성 칸 형식). 알파는 버린다 */
export function themeHex(token: string): string {
  const channels = (themeColor(token).match(CHANNEL_PATTERN) ?? [])
    .slice(0, RGB_CHANNELS)
    .map((value) =>
      Math.round(Number(value)).toString(HEX_RADIX).padStart(HEX_DIGITS, '0'),
    );
  return `#${channels.join('')}`;
}
