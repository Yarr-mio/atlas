import { describe, expect, it } from 'vitest';
import {
  forgetProject,
  parseRecentProjects,
  rememberProject,
} from '@/features/app-shell/lib/last-project-storage';

const ATLAS = { ws: 'polaris', projectKey: 'ATLAS' };
const MIO = { ws: 'polaris', projectKey: 'MIO' };
const TOY = { ws: 'side', projectKey: 'TOY' };

describe('마지막 프로젝트 기억', () => {
  it('연 프로젝트를 맨 앞에 두고 팀마다 하나만 남긴다', () => {
    expect(rememberProject([TOY, ATLAS], MIO)).toEqual([MIO, TOY]);
    expect(rememberProject([], ATLAS)).toEqual([ATLAS]);
  });

  it('잊으면 그 프로젝트만 빠진다', () => {
    expect(forgetProject([ATLAS, TOY], ATLAS)).toEqual([TOY]);
    const recent = [TOY];
    expect(forgetProject(recent, ATLAS)).toBe(recent);
  });

  it('저장된 글이 없거나 깨졌으면 빈 목록, 모양이 틀린 항목은 버린다', () => {
    expect(parseRecentProjects(null)).toEqual([]);
    expect(parseRecentProjects('{')).toEqual([]);
    expect(parseRecentProjects('{"ws":"polaris"}')).toEqual([]);
    expect(
      parseRecentProjects(
        JSON.stringify([ATLAS, { ws: 1 }, { ...TOY, extra: true }]),
      ),
    ).toEqual([ATLAS, TOY]);
  });
});
