import { describe, expect, it } from 'vitest';
import { InboxMailTemplates } from '@/modules/inbox-mail/inbox-mail-templates.ts';
import {
  FAKE_KIND,
  fakeTemplate,
  pendingMail,
  UNREGISTERED_KIND,
} from '@/modules/inbox-mail/testing/fake-inbox-mail-store.ts';

describe('InboxMailTemplates', () => {
  it('처음에는 비어 있어 어떤 kind도 메일을 만들지 않는다', async () => {
    expect(await new InboxMailTemplates().compose(pendingMail())).toBeNull();
  });

  it('등록한 kind는 그 템플릿으로 제목 · 본문을 만든다', async () => {
    const templates = new InboxMailTemplates();
    templates.register(FAKE_KIND, fakeTemplate);
    expect(await templates.compose(pendingMail({ sourceId: 's9' }))).toEqual({
      subject: '가짜 알림 s9',
      text: '가짜 알림 본문 s9',
    });
    expect(
      await templates.compose(pendingMail({ kind: UNREGISTERED_KIND })),
    ).toBeNull();
  });

  it('같은 kind를 두 번 등록하지 않는다', () => {
    const templates = new InboxMailTemplates();
    templates.register(FAKE_KIND, fakeTemplate);
    expect(() => templates.register(FAKE_KIND, fakeTemplate)).toThrow();
  });
});
