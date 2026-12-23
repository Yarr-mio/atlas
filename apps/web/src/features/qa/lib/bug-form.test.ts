import { describe, expect, it } from 'vitest';
import {
  bugWriteInput,
  draftReady,
  emptyBugForm,
  submitReady,
  switchBugKind,
} from './bug-form';

describe('버그 리포트 작성 값', () => {
  it('종류를 바꿔도 공통 값과 종류별 값을 유지한다', () => {
    const started = {
      ...emptyBugForm('bug'),
      title: '동의 풀림',
      deviceInfo: 'iPhone',
      currentUi: '저장 목록',
    };
    const next = switchBugKind(started, 'improvement');
    expect(next.title).toBe('동의 풀림');
    expect(next.deviceInfo).toBe('iPhone');
    expect(next.currentUi).toBe('저장 목록');
    expect(next.severity).toBe('improvement');
  });

  it('저장할 때는 현재 종류 칸만 보낸다', () => {
    const form = {
      ...emptyBugForm('improvement'),
      title: '정렬',
      featureArea: '홈',
      deviceInfo: 'iPhone',
      wantedChange: '고를 수 있게',
    };
    const input = bugWriteInput(form, 'submit');
    expect(input.kind).toBe('improvement');
    expect(input).not.toHaveProperty('deviceInfo');
    expect(input).toMatchObject({ wantedChange: '고를 수 있게' });
  });

  it('임시 저장은 제목만, 올리기는 기능 영역과 심각도도 본다', () => {
    const draft = { ...emptyBugForm('bug'), title: '제목' };
    expect(draftReady(emptyBugForm('bug'))).toBe(false);
    expect(draftReady(draft)).toBe(true);
    expect(submitReady(draft)).toBe(false);
    expect(
      submitReady({ ...draft, featureArea: '홈', severity: 'major' }),
    ).toBe(true);
  });
});
