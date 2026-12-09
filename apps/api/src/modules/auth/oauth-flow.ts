import { OAuthProvider } from '@polaris/schema';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const STATE_BYTES = 24;

export const FlowMode = z.enum(['login', 'link']);
export type FlowMode = z.infer<typeof FlowMode>;

/** 제공자에 다녀오는 동안 쿠키에 두는 값. state는 콜백의 state와 같아야 한다 */
const OAuthFlow = z.object({
  state: z.string(),
  provider: OAuthProvider,
  mode: FlowMode,
});
export type OAuthFlow = z.infer<typeof OAuthFlow>;

export function startFlow(provider: OAuthProvider, mode: FlowMode): OAuthFlow {
  return {
    state: randomBytes(STATE_BYTES).toString('base64url'),
    provider,
    mode,
  };
}

export function encodeFlow(flow: OAuthFlow): string {
  return Buffer.from(JSON.stringify(flow)).toString('base64url');
}

/** 쿠키 값을 풀고, 콜백의 제공자 · state와 맞을 때만 돌려준다 */
export function matchFlow(
  raw: string | null,
  provider: OAuthProvider,
  state: string,
): OAuthFlow | null {
  if (raw === null) {
    return null;
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const parsed = OAuthFlow.safeParse(decoded);
  if (!parsed.success) {
    return null;
  }
  const flow = parsed.data;
  return flow.provider === provider && flow.state === state ? flow : null;
}
