import { describe, expect, it } from 'vitest';
import {
  NoticeRecipientsQuery,
  RespondChangeNoticeInput,
} from './change-notice.ts';

const VERSION = '00000000-0000-4000-8000-0000000000aa';

describe('NoticeRecipientsQuery', () => {
  it('태그는 event만, 복원은 versionId까지 있어야 한다', () => {
    const accepts = (value: unknown) =>
      NoticeRecipientsQuery.safeParse(value).success;
    expect(accepts({ event: 'tag' })).toBe(true);
    expect(accepts({ event: 'restore', versionId: VERSION })).toBe(true);
    expect(accepts({ event: 'restore' })).toBe(false);
  });
});

describe('RespondChangeNoticeInput (CD-28)', () => {
  it('확인함 없이 반영함 · 일정 영향만 보낼 수 없고, 빈 메모는 막는다', () => {
    const accepts = (value: unknown) =>
      RespondChangeNoticeInput.safeParse(value).success;
    expect(accepts({ acknowledged: true })).toBe(true);
    expect(accepts({ acknowledged: true, scheduleImpactNote: '이틀' })).toBe(
      true,
    );
    expect(accepts({ applied: true })).toBe(false);
    expect(accepts({ acknowledged: true, scheduleImpactNote: ' ' })).toBe(
      false,
    );
  });
});
