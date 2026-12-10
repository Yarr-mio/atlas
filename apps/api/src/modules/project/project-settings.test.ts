import { describe, expect, it } from 'vitest';
import { readProjectSettings } from '@/modules/project/project-settings.ts';

describe('readProjectSettings', () => {
  it('빈 설정은 에이전트 직접 수정 꺼짐', () => {
    expect(readProjectSettings({})).toEqual({ agentDirectEdit: false });
  });

  it('저장된 값을 읽는다', () => {
    expect(readProjectSettings({ agentDirectEdit: true })).toEqual({
      agentDirectEdit: true,
    });
  });

  it('형식이 다른 값은 기본값으로 읽는다', () => {
    expect(readProjectSettings({ agentDirectEdit: 'yes' })).toEqual({
      agentDirectEdit: false,
    });
    expect(readProjectSettings(null)).toEqual({ agentDirectEdit: false });
  });
});
