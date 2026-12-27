import { describe, expect, it } from 'vitest';
import {
  bugSeverity,
  bugSupplementInput,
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

  it('개선 제안은 Improvement로 고정하고 다른 종류로 바꾸면 이전 심각도로 돌아온다', () => {
    const major = {
      ...emptyBugForm('bug'),
      title: '정렬',
      featureArea: '홈',
      severity: 'major' as const,
    };
    const improvement = switchBugKind(major, 'improvement');
    expect(bugWriteInput(improvement, 'submit').severity).toBe('improvement');
    expect(bugSeverity(switchBugKind(improvement, 'bug'))).toBe('major');
    const fromImprovement = switchBugKind(emptyBugForm('improvement'), 'bug');
    expect(bugSeverity(fromImprovement)).toBe('');
    expect(submitReady({ ...fromImprovement, ...{ title: 'a' } })).toBe(false);
  });

  it('보완은 바꾼 연결과 첨부만 보낸다', () => {
    const initial = {
      ...emptyBugForm('bug'),
      title: '동의 풀림',
      attachments: [{ assetId: 'a', fileName: 'a.png' }],
    };
    const kept = bugSupplementInput({ ...initial, reproSteps: '1' }, initial);
    expect(kept).toMatchObject({ kind: 'bug', reproSteps: '1' });
    expect(kept).not.toHaveProperty('attachments');
    expect(kept).not.toHaveProperty('links');
    const removed = bugSupplementInput(
      { ...initial, attachments: [] },
      initial,
    );
    expect(removed.attachments).toEqual([]);
  });

  it('담당 파트는 보내지 않고 보완의 심각도는 바꿨을 때만 보낸다', () => {
    const form = { ...emptyBugForm('bug'), severity: 'major' as const };
    expect(bugWriteInput(form, 'submit')).not.toHaveProperty('ownerPart');
    expect(bugSupplementInput(form, form)).not.toHaveProperty('severity');
    expect(
      bugSupplementInput({ ...form, severity: 'minor' }, form).severity,
    ).toBe('minor');
  });

  it('담당을 고르지 않으면 null로 보내고 보완에는 담당을 보내지 않는다', () => {
    const form = { ...emptyBugForm('bug'), title: '동의 풀림' };
    expect(bugWriteInput(form, 'submit').assigneeId).toBeNull();
    const chosen = { ...form, assigneeId: 'user' };
    expect(bugWriteInput(chosen, 'draft').assigneeId).toBe('user');
    expect(bugSupplementInput(chosen, form)).not.toHaveProperty('assigneeId');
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
