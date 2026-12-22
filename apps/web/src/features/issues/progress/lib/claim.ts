import type { IssueClaim } from '@polaris/schema';

/** 만료 전 점유만 "작업 중"으로 보인다(만료된 점유는 남아 있어도 비어 있는 것으로 본다) */
export function activeClaim(
  claim: IssueClaim | null,
  now: Date,
): IssueClaim | null {
  return claim && new Date(claim.expiresAt) > now ? claim : null;
}

/** 점유 줄 글: "민석 작업 중", 에이전트면 "via 에이전트"를 붙인다 */
export function claimLabel(claim: IssueClaim): string {
  const working = `${claim.user.name} 작업 중`;
  return claim.viaGrantId === null ? working : `${working} · via 에이전트`;
}
