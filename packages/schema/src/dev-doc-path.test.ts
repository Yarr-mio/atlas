import { describe, expect, it } from 'vitest';
import {
  DEV_DOC_SLUG_FALLBACK,
  DEV_DOC_SLUG_MAX,
  devBranchSlug,
  devDocBaseFileName,
  devDocDate,
  devDocPath,
  devDocTitleSlug,
  devDocUniqueFileName,
  isReservedDevDocTitle,
} from './dev-doc-path.ts';

describe('브랜치 slug', () => {
  it('`/`를 `-`로 바꾼다', () => {
    expect(devBranchSlug('feat/21-chat-api')).toBe('feat-21-chat-api');
    expect(devBranchSlug('a/b/c')).toBe('a-b-c');
    expect(devBranchSlug('main')).toBe('main');
  });
});

describe('제목 slug', () => {
  it('한글은 그대로, 공백은 `-`, 영문은 소문자', () => {
    expect(devDocTitleSlug('저장 목록 계획')).toBe('저장-목록-계획');
    expect(devDocTitleSlug('Chat API 분석')).toBe('chat-api-분석');
  });

  it('파일명에 못 쓰는 글자를 지우고 `-`를 하나로 줄인다', () => {
    expect(devDocTitleSlug('  a / b : c?  ')).toBe('a-b-c');
    expect(devDocTitleSlug('[[링크]] #제목')).toBe('링크-제목');
    expect(devDocTitleSlug('v1.2_draft')).toBe('v1.2_draft');
  });

  it('글자가 하나도 없으면 기본 이름', () => {
    expect(devDocTitleSlug('!!! ???')).toBe(DEV_DOC_SLUG_FALLBACK);
  });

  it('길이를 자르고 끝의 `-`를 지운다', () => {
    const slug = devDocTitleSlug(`${'가'.repeat(DEV_DOC_SLUG_MAX - 1)} 나다`);
    expect([...slug]).toHaveLength(DEV_DOC_SLUG_MAX - 1);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('날짜', () => {
  it('서울 날짜로 정한다', () => {
    expect(devDocDate(new Date('2026-12-22T15:30:00Z'))).toBe('2026-12-23');
    expect(devDocDate(new Date('2026-12-22T14:59:59Z'))).toBe('2026-12-22');
  });
});

describe('파일명 · 경로', () => {
  it('`YYYY-MM-DD-<slug>`', () => {
    expect(devDocBaseFileName('2026-11-24', '저장 목록 계획')).toBe(
      '2026-11-24-저장-목록-계획',
    );
  });

  it('같은 이름이 있으면 `-2` · `-3`', () => {
    const base = '2026-11-24-plan';
    expect(devDocUniqueFileName(base, new Set())).toBe(base);
    expect(devDocUniqueFileName(base, new Set([base]))).toBe(`${base}-2`);
    expect(devDocUniqueFileName(base, new Set([base, `${base}-2`]))).toBe(
      `${base}-3`,
    );
    expect(devDocUniqueFileName(base, new Set([`${base}-2`]))).toBe(base);
  });

  it('`<branch-slug>/<카테고리>/<파일명>`', () => {
    expect(
      devDocPath({
        branchSlug: 'feat-12-saved-list',
        category: 'work_log',
        fileName: '2026-11-25-세션-저장-구현',
      }),
    ).toBe('feat-12-saved-list/Work-log/2026-11-25-세션-저장-구현');
  });
});

describe('예약어', () => {
  it('고정 문서 이름과 같은 slug면 쓸 수 없다', () => {
    expect(isReservedDevDocTitle('API 명세')).toBe(true);
    expect(isReservedDevDocTitle('erd')).toBe(true);
    expect(isReservedDevDocTitle('환경 배포')).toBe(true);
    expect(isReservedDevDocTitle('아키텍처 개요')).toBe(true);
    expect(isReservedDevDocTitle('ERD 정리')).toBe(false);
  });
});
