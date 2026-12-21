import { describe, expect, it } from 'vitest';
import {
  hasUnsavedLinks,
  markLinksUnsaved,
} from '@/editors/links/lib/unsaved-links';
import { notifyDocumentSaved } from '@/shared/realtime/document-saves';

const PRD = '00000000-0000-4000-8000-0000000000a1';
const POLICY = '00000000-0000-4000-8000-0000000000a3';

describe('투영 전 연결 (POL-13)', () => {
  it('연결을 바꾼 문서마다 그 문서의 저장 알림이 올 때까지 "모름"이다', () => {
    expect(hasUnsavedLinks()).toBe(false);
    markLinksUnsaved(PRD);
    markLinksUnsaved(PRD);
    markLinksUnsaved(POLICY);
    expect(hasUnsavedLinks()).toBe(true);

    notifyDocumentSaved(PRD);
    expect(hasUnsavedLinks()).toBe(true);
    notifyDocumentSaved(POLICY);
    expect(hasUnsavedLinks()).toBe(false);

    markLinksUnsaved(PRD);
    expect(hasUnsavedLinks()).toBe(true);
    notifyDocumentSaved(PRD);
    expect(hasUnsavedLinks()).toBe(false);
  });
});
