/** 의미 토큰(--color-*)이 브라우저에서 계산된 색 문자열을 돌려준다. 컴포넌트가 그 토큰을 썼는지 비교할 때 쓴다. */
export function tokenColor(token: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(--color-${token})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}
