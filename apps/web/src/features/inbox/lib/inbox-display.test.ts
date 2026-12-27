import type { InboxItem } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { inboxBadgeText } from '@/features/inbox/lib/inbox-badge';
import {
  inboxExcerpt,
  inboxLink,
  inboxMeta,
  inboxTabLabel,
  inboxTitle,
} from '@/features/inbox/lib/inbox-display';

const NOW = new Date('2026-12-21T12:00:00Z');

const DOCUMENT_ID = '0193f6b0-0000-7000-8000-000000000003';

const ITEM: InboxItem = {
  id: '0193f6b0-0000-7000-8000-000000000001',
  kind: 'version_approved',
  actor: { id: '0193f6b0-0000-7000-8000-000000000002', name: '하늘' },
  target: {
    type: 'version',
    projectKey: 'ATLAS',
    documentId: DOCUMENT_ID,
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

  it('승인 취소 항목은 취소 이유를 보인다. 승인 항목에는 없다', () => {
    expect(inboxExcerpt(ITEM)).toBeNull();
    expect(
      inboxExcerpt({
        ...ITEM,
        kind: 'version_approval_revoked',
        target: {
          type: 'version',
          projectKey: 'ATLAS',
          documentId: DOCUMENT_ID,
          documentKind: 'prd',
          label: '1.1.0',
          revokeReason: 'FR-02 재검토',
        },
      }),
    ).toBe('이유: FR-02 재검토');
  });

  it('멘션: 문서 댓글 + 따옴표 댓글 글', () => {
    const mention: InboxItem = {
      ...ITEM,
      kind: 'mention',
      target: {
        type: 'comment',
        projectKey: 'ATLAS',
        documentId: DOCUMENT_ID,
        documentKind: 'prd',
        devDocId: null,
        threadId: ITEM.id,
        targetLabel: null,
        excerpt: '@민석 확인',
        deleted: false,
      },
    };
    expect(inboxTitle(mention)).toBe('PRD 댓글');
    const named: InboxItem = {
      ...mention,
      target: {
        type: 'comment',
        projectKey: 'ATLAS',
        documentId: DOCUMENT_ID,
        documentKind: 'prd',
        devDocId: null,
        threadId: ITEM.id,
        targetLabel: 'FR-01 · 공고 저장',
        excerpt: '@민석 확인',
        deleted: false,
      },
    };
    expect(inboxTitle(named)).toBe('FR-01 · 공고 저장 · PRD 댓글');
    expect(inboxExcerpt(mention)).toBe('"@민석 확인"');
    expect(inboxExcerpt(ITEM)).toBeNull();
    const deleted: InboxItem = {
      ...named,
      target: { ...named.target, deleted: true } as InboxItem['target'],
    };
    expect(inboxTitle(deleted)).toBe('삭제된 문서 · 댓글');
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

  it('이슈: 키 · 제목 · 담당 지정 / 인계, 인계는 요약을 따옴표로', () => {
    const assigned: InboxItem = {
      ...ITEM,
      kind: 'issue_assigned',
      target: {
        type: 'issue',
        projectKey: 'ATLAS',
        issueNumber: 21,
        issueKey: 'ATLAS-21',
        title: '채팅 API',
        summary: null,
        entryId: null,
        deleted: false,
      },
    };
    expect(inboxTitle(assigned)).toBe('ATLAS-21 채팅 API · 담당 지정');
    expect(inboxExcerpt(assigned)).toBeNull();
    const handoff: InboxItem = {
      ...assigned,
      kind: 'issue_handoff',
      target: {
        ...assigned.target,
        summary: '재연결 처리 넘김',
      } as InboxItem['target'],
    };
    expect(inboxTitle(handoff)).toBe('ATLAS-21 채팅 API · 인계');
    expect(inboxExcerpt(handoff)).toBe('"재연결 처리 넘김"');
    const deleted: InboxItem = {
      ...assigned,
      target: { ...assigned.target, deleted: true } as InboxItem['target'],
    };
    expect(inboxTitle(deleted)).toBe('삭제된 이슈 · 담당 지정');
    const mention: InboxItem = {
      ...assigned,
      kind: 'mention',
      target: {
        ...assigned.target,
        summary: '@지은 확인 부탁',
        entryId: '0193b2b0-0000-7000-8000-000000000001',
      } as InboxItem['target'],
    };
    expect(inboxTitle(mention)).toBe('ATLAS-21 채팅 API · 댓글');
    expect(inboxExcerpt(mention)).toBe('"@지은 확인 부탁"');
  });

  it('QA 담당: 번호 · 이름 · 담당 지정', () => {
    const assigned: InboxItem = {
      ...ITEM,
      kind: 'qa_case_assigned',
      target: {
        type: 'qa_case',
        projectKey: 'ATLAS',
        qaCaseId: '0193f6b0-0000-7000-8000-000000000010',
        seq: 3,
        qaCaseKey: 'QA-3',
        name: '로그인 흐름',
      },
    };
    expect(inboxTitle(assigned)).toBe('QA-3 로그인 흐름 · 담당 지정');
    expect(inboxTitle({ ...assigned, kind: 'qa_case_completion' })).toBe(
      'QA-3 로그인 흐름 · 완료 확인 요청',
    );
    expect(inboxTitle({ ...assigned, kind: 'qa_case_returned' })).toBe(
      'QA-3 로그인 흐름 · 완료 요청 되돌림',
    );
    expect(inboxExcerpt(assigned)).toBeNull();
  });

  it('버그 담당: 번호 · 제목 · 담당 지정', () => {
    const assigned: InboxItem = {
      ...ITEM,
      kind: 'qa_bug_assigned',
      target: {
        type: 'qa_bug',
        projectKey: 'ATLAS',
        bugReportId: '0193f6b0-0000-7000-8000-000000000011',
        seq: 12,
        bugKey: 'BUG-12',
        title: '동의 풀림',
        urgent: false,
      },
    };
    expect(inboxTitle(assigned)).toBe('BUG-12 동의 풀림 · 담당 지정');
    expect(inboxExcerpt(assigned)).toBeNull();
    expect(inboxTitle({ ...assigned, kind: 'qa_bug_reopened' })).toBe(
      'BUG-12 동의 풀림 · 재오픈',
    );
    expect(inboxTitle({ ...assigned, kind: 'qa_bug_on_hold' })).toBe(
      'BUG-12 동의 풀림 · 보류',
    );
    expect(inboxTitle({ ...assigned, kind: 'qa_bug_repro_supplied' })).toBe(
      'BUG-12 동의 풀림 · 재현 정보 보완',
    );
    expect(inboxTitle({ ...assigned, kind: 'qa_bug_reassigned' })).toBe(
      'BUG-12 동의 풀림 · 담당 변경',
    );
    expect(inboxTitle({ ...assigned, kind: 'qa_bug_edited' })).toBe(
      'BUG-12 동의 풀림 · 본문 수정',
    );
    const mention: InboxItem = { ...assigned, kind: 'mention' };
    expect(inboxTitle(mention)).toBe('BUG-12 동의 풀림 · 기록');
    expect(inboxLink(mention)).toBe('버그 리포트 열기');
  });
});
