import type { PresenceColor } from '@polaris/schema';

/** 접속자 이름표 색 키 → 의미 토큰(--color-*) 이름. 커서 · 이름표(편집기 웨이브)와 아바타가 쓴다 */
export const PRESENCE_TOKEN: Record<PresenceColor, string> = {
  green: 'presence-green',
  violet: 'presence-violet',
  amber: 'presence-amber',
};
