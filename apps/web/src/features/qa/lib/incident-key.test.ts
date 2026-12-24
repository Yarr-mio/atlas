import { QA_INCIDENT_SEQ_MAX, qaIncidentKey } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { parseQaIncidentKey } from '@/features/qa/lib/incident-key';

describe('장애 리포트 주소 번호', () => {
  it('INC 번호를 seq로 읽는다', () => {
    expect(parseQaIncidentKey(qaIncidentKey(12))).toBe(12);
  });

  it.each(['INC-0', 'INC-01', 'inc-1', 'BUG-1', 'INC-', 'INC-1a'])(
    '%s는 거절한다',
    (value) => {
      expect(parseQaIncidentKey(value)).toBeNull();
    },
  );

  it('저장할 수 없는 큰 번호는 거절한다', () => {
    expect(
      parseQaIncidentKey(qaIncidentKey(QA_INCIDENT_SEQ_MAX + 1)),
    ).toBeNull();
  });
});
