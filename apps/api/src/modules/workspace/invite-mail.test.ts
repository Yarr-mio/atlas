import { describe, expect, it } from 'vitest';
import { inviteMail } from '@/modules/workspace/invite-mail.ts';

describe('inviteMail', () => {
  it('팀 이름 · 초대한 사람 · 역할 · 만료와 수락 링크를 싣는다', () => {
    const url = 'http://app.test/invite/abc';
    const mail = inviteMail({
      to: 'jieun@example.com',
      workspaceName: 'Acme 팀',
      inviterName: '민석',
      role: 'admin',
      url,
    });
    expect(mail.to).toBe('jieun@example.com');
    expect(mail.subject).toBe(
      '[Polaris Atlas] 민석님이 Acme 팀에 초대했습니다',
    );
    expect(mail.text).toContain('팀: Acme 팀');
    expect(mail.text).toContain('초대한 사람: 민석');
    expect(mail.text).toContain('팀 역할: admin');
    expect(mail.text).toContain('7일 안에 수락해 주세요');
    expect(mail.text.split('\n')).toContain(url);
  });
});
