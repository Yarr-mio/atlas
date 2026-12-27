import { describe, expect, it } from 'vitest';
import {
  QaBugActivityDetail,
  qaBugRoundLabel,
  qaBugSeverityOf,
  qaBugSupplemented,
} from './index.ts';

const REPORTER = 'reporter';
const DEV = 'dev';

function record(userId: string, detail: QaBugActivityDetail | null = null) {
  return { actor: { userId }, detail };
}

const REQUEST = record(DEV, {
  type: 'repro_request',
  reason: 'missing_info',
  memo: '기기',
});

describe('버그 리포트 보완 판정', () => {
  it('마지막 요청 뒤 보고자의 기록이 있어야 보완한 것으로 본다', () => {
    const answered = [REQUEST, record(REPORTER)];
    expect(qaBugSupplemented([REQUEST], REPORTER)).toBe(false);
    expect(qaBugSupplemented([REQUEST, record(DEV)], REPORTER)).toBe(false);
    expect(qaBugSupplemented(answered, REPORTER)).toBe(true);
    expect(qaBugSupplemented([...answered, REQUEST], REPORTER)).toBe(false);
  });

  it('심각도와 담당 파트만 고친 기록은 보완으로 보지 않는다', () => {
    const severity = { field: 'severity', before: 'major', after: 'minor' };
    const part = { field: 'owner_part', before: null, after: 'backend' };
    const steps = { field: 'repro_steps', before: null, after: '가입' };
    const judge = (type: 'triage' | 'supplement', changes: unknown[]) =>
      qaBugSupplemented(
        [
          REQUEST,
          record(REPORTER, QaBugActivityDetail.parse({ type, changes })),
        ],
        REPORTER,
      );
    expect(judge('triage', [severity, part])).toBe(false);
    expect(judge('supplement', [severity])).toBe(false);
    expect(judge('supplement', [severity, steps])).toBe(true);
  });

  it('요청 값이 없는 예전 기록은 막지 않는다', () => {
    expect(qaBugSupplemented([record(DEV)], REPORTER)).toBe(true);
  });
});

describe('종류별 심각도와 회차 이름', () => {
  it('개선 제안만 Improvement와 반영을 쓴다', () => {
    expect(qaBugSeverityOf({ kind: 'improvement', severity: 'major' })).toBe(
      'improvement',
    );
    expect(qaBugSeverityOf({ kind: 'bug', severity: 'major' })).toBe('major');
    expect(qaBugSeverityOf({ kind: 'incident' })).toBeNull();
    expect(qaBugRoundLabel('improvement', 1)).toBe('1차 반영');
    expect(qaBugRoundLabel('incident', 2)).toBe('2차 해결');
  });
});
