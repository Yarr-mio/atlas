import { describe, expect, it } from 'vitest';
import { encodeFlow, matchFlow, startFlow } from '@/modules/auth/oauth-flow.ts';

describe('OAuth 흐름 쿠키', () => {
  const flow = startFlow('google', 'link');

  it('제공자 · state가 맞으면 흐름을 돌려준다', () => {
    expect(matchFlow(encodeFlow(flow), 'google', flow.state)).toEqual(flow);
  });

  it('state나 제공자가 다르면 null', () => {
    expect(matchFlow(encodeFlow(flow), 'google', 'other')).toBeNull();
    expect(matchFlow(encodeFlow(flow), 'github', flow.state)).toBeNull();
  });

  it('쿠키가 없거나 깨졌으면 null', () => {
    expect(matchFlow(null, 'google', flow.state)).toBeNull();
    expect(matchFlow('!!', 'google', flow.state)).toBeNull();
  });
});
