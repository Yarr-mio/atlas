import { type LinkTarget, PlanningSuggestionReasonKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  matchedWords,
  mergeSuggestions,
  titleWords,
  WEAK_SUGGESTION_LIMIT,
} from '@/modules/dev-link/planning-suggestion.ts';

const { branch_issue: BRANCH_ISSUE, title: TITLE } =
  PlanningSuggestionReasonKind.enum;
const DOCUMENT_ID = '0193a000-0000-7000-8000-000000000001';

function target(itemKey: string): LinkTarget {
  return {
    documentId: DOCUMENT_ID,
    documentKind: 'prd',
    itemKey,
    kind: 'requirement',
    code: null,
    label: itemKey,
    deleted: false,
  };
}

describe('제목 낱말', () => {
  it('기호로 나누고 한 글자 · 겹친 낱말은 뺀다', () => {
    expect(titleWords('채팅 API · 채팅방 (새 api)')).toEqual([
      '채팅',
      'api',
      '채팅방',
    ]);
    expect(titleWords(' % _ ')).toEqual([]);
  });

  it('대소문자와 자모 분리는 가리지 않는다', () => {
    expect(
      matchedWords('채팅 Api 목록'.normalize('NFD'), ['채팅', 'api']),
    ).toBe(2);
  });
});

describe('후보 합치기', () => {
  it('같은 항목은 하나로 합쳐 근거를 모두 싣고, 강한 근거부터 보인다', () => {
    const items = mergeSuggestions([
      { target: target('제목만'), kind: 'title', words: 3 },
      { target: target('겹침'), kind: 'title', words: 1 },
      { target: target('폴더'), kind: 'folder_docs', devDocId: 'a' },
      { target: target('폴더'), kind: 'folder_docs', devDocId: 'b' },
      { target: target('폴더'), kind: 'folder_docs', devDocId: 'b' },
      { target: target('겹침'), kind: 'folder_docs', devDocId: 'a' },
      { target: target('겹침'), kind: 'branch_issue', issueKey: 'ATLAS-1' },
      { target: target('겹침'), kind: 'branch_issue', issueKey: 'ATLAS-2' },
    ]);
    expect(items).toEqual([
      {
        target: target('겹침'),
        reasons: [
          { kind: 'branch_issue', issueKeys: ['ATLAS-1', 'ATLAS-2'] },
          { kind: 'folder_docs', count: 1 },
          { kind: 'title' },
        ],
      },
      { target: target('폴더'), reasons: [{ kind: 'folder_docs', count: 2 }] },
      { target: target('제목만'), reasons: [{ kind: 'title' }] },
    ]);
  });

  it('브랜치 이슈 후보는 모두, 나머지는 상한까지만 남긴다', () => {
    const many = Array.from({ length: WEAK_SUGGESTION_LIMIT + 2 }, (_, n) => n);
    const items = mergeSuggestions([
      ...many.map((n) => ({
        target: target(`t${n}`),
        kind: TITLE,
        words: 1,
      })),
      ...many.map((n) => ({
        target: target(`i${n}`),
        kind: BRANCH_ISSUE,
        issueKey: 'ATLAS-1',
      })),
    ]);
    const kinds = items.map(({ reasons }) => reasons[0]?.kind);
    expect(kinds.filter((kind) => kind === BRANCH_ISSUE)).toHaveLength(
      many.length,
    );
    expect(kinds.filter((kind) => kind === TITLE)).toHaveLength(
      WEAK_SUGGESTION_LIMIT,
    );
  });
});
