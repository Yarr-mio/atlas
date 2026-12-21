import type { InboxItem } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  inboxBadgeText,
  inboxMeta,
  inboxTabLabel,
  inboxTitle,
} from '@/features/inbox/lib/inbox-display';

const NOW = new Date('2026-12-21T12:00:00Z');

const ITEM: InboxItem = {
  id: '0193f6b0-0000-7000-8000-000000000001',
  kind: 'version_approved',
  actor: { id: '0193f6b0-0000-7000-8000-000000000002', name: '하늘' },
  version: {
    projectKey: 'ATLAS',
    documentId: '0193f6b0-0000-7000-8000-000000000003',
    documentKind: 'prd',
    label: '1.1.0',
  },
  createdAt: '2026-12-21T11:59:30Z',
  resolvedAt: null,
};

describe('받은함 항목 문구', () => {
  it('무엇: 문서 종류 · 버전 · 승인 또는 승인 취소', () => {
    expect(inboxTitle(ITEM)).toBe('PRD v1.1.0 승인');
    expect(inboxTitle({ ...ITEM, kind: 'version_approval_revoked' })).toBe(
      'PRD v1.1.0 승인 취소',
    );
  });

  it('누가 · 언제', () => {
    expect(inboxMeta(ITEM, NOW)).toBe('하늘 · 방금');
    expect(inboxMeta({ ...ITEM, actor: null }, NOW)).toBe('시스템 · 방금');
  });
});

describe('종 배지 · 탭', () => {
  it('0이면 배지가 없고 99를 넘으면 줄인다', () => {
    expect(inboxBadgeText(0)).toBeNull();
    expect(inboxBadgeText(3)).toBe('3');
    expect(inboxBadgeText(120)).toBe('99+');
  });

  it('미해결 탭에 미해결 수를 붙인다', () => {
    expect(inboxTabLabel('open', 4)).toBe('미해결 4');
    expect(inboxTabLabel('resolved', 4)).toBe('해결됨');
  });
});
