import { describe, expect, it } from 'vitest';
import {
  parseTeamSettingsSearch,
  visibleTabs,
} from '@/features/workspace-settings/settings-search';

describe('팀 설정 탭', () => {
  it('모르는 탭은 멤버로', () => {
    expect(parseTeamSettingsSearch({ tab: 'audit' })).toEqual({ tab: 'audit' });
    expect(parseTeamSettingsSearch({ tab: 'x' })).toEqual({ tab: 'members' });
  });

  it('member는 멤버 · 에이전트 지침만 본다', () => {
    expect(visibleTabs('member')).toEqual(['members', 'agent-guide']);
    expect(visibleTabs('admin')).toHaveLength(5);
  });
});
