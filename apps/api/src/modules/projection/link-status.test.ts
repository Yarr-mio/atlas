import { describe, expect, it } from 'vitest';
import {
  initialAcknowledgedMark,
  linkStatus,
  needsContractReview,
  needsCsvReview,
  type ReviewEnd,
} from '@/modules/projection/link-status.ts';

describe('링크 재검토 판정 (S-3)', () => {
  const target = { contentHash: 'h1', deleted: false };

  it('확인값이 대상 해시와 같으면 ok, 다르면 재검토 필요', () => {
    expect(linkStatus({ acknowledgedHash: 'h1' }, target)).toBe('ok');
    expect(linkStatus({ acknowledgedHash: 'h0' }, target)).toBe('needs_review');
    expect(linkStatus({ acknowledgedHash: null }, target)).toBe('needs_review');
  });

  it('개발 문서(content_hash 없음)는 내용이 바뀌어도 ok, 지워지면 끊김', () => {
    const devDoc = { contentHash: null, deleted: false };
    expect(linkStatus({ acknowledgedHash: null }, devDoc)).toBe('ok');
    expect(
      linkStatus({ acknowledgedHash: null }, { ...devDoc, deleted: true }),
    ).toBe('broken');
  });

  it('대상이 없거나 지워지면 끊김', () => {
    expect(linkStatus({ acknowledgedHash: 'h1' }, null)).toBe('broken');
    expect(
      linkStatus({ acknowledgedHash: 'h1' }, { ...target, deleted: true }),
    ).toBe('broken');
  });
});

describe('"바뀜" 배지 판정 (TR-7 ②)', () => {
  const end = (
    kind: ReviewEnd['kind'],
    reviewMark: string | null = null,
  ): ReviewEnd => ({ kind, reviewMark, deleted: false });
  const row = end('policy_row', 'm1');
  const fr = end('requirement');
  const screen = end('screen');

  it('덮어쓴 정책 행 ↔ FR · 화면이면 방향과 상관없이 확인값이 다를 때만 뜬다', () => {
    expect(needsCsvReview({ acknowledgedMark: null }, fr, row)).toBe(true);
    expect(needsCsvReview({ acknowledgedMark: null }, row, screen)).toBe(true);
    expect(needsCsvReview({ acknowledgedMark: 'm1' }, fr, row)).toBe(false);
    expect(needsCsvReview({ acknowledgedMark: 'm0' }, row, fr)).toBe(true);
  });

  it('덮어쓴 적 없는 행, 다른 종류 끝, 지운 끝에는 뜨지 않는다', () => {
    expect(
      needsCsvReview({ acknowledgedMark: null }, fr, end('policy_row')),
    ).toBe(false);
    expect(
      needsCsvReview({ acknowledgedMark: null }, end('screen_element'), row),
    ).toBe(false);
    expect(
      needsCsvReview({ acknowledgedMark: null }, fr, { ...row, deleted: true }),
    ).toBe(false);
    expect(needsCsvReview({ acknowledgedMark: null }, fr, null)).toBe(false);
  });

  it('화면 요소의 클릭 동작만 바뀌어 해시가 달라져도 배지는 없다', () => {
    const element = { ...end('screen_element'), contentHash: 'after-click' };
    expect(linkStatus({ acknowledgedHash: 'before-click' }, element)).toBe(
      'needs_review',
    );
    expect(needsCsvReview({ acknowledgedMark: null }, fr, element)).toBe(false);
  });

  it('처음 투영하는 연결은 그때의 덮어쓰기 표시를 확인값으로 삼는다', () => {
    expect(initialAcknowledgedMark(fr, row)).toBe('m1');
    expect(initialAcknowledgedMark(row, screen)).toBe('m1');
    expect(initialAcknowledgedMark(fr, screen)).toBeNull();
    expect(initialAcknowledgedMark(fr, null)).toBeNull();
  });
});

describe('"API · 테이블이 바뀜" 배지 판정 (TR-7 ③ · CD-9)', () => {
  const fr = { kind: 'requirement', deleted: false } as const;
  const api = { kind: 'endpoint', deleted: false, contentHash: 'h1' } as const;
  const old = { acknowledgedHash: 'h0' };

  it('FR · 화면에서 나간 엔드포인트 · 테이블 연결의 해시가 확인값과 다르면 뜬다', () => {
    expect(needsContractReview(old, fr, api)).toBe(true);
    expect(
      needsContractReview(
        old,
        { ...fr, kind: 'screen' },
        { ...api, kind: 'erd_table' },
      ),
    ).toBe(true);
    expect(needsContractReview({ acknowledgedHash: 'h1' }, fr, api)).toBe(
      false,
    );
  });

  it('다른 종류 끝, 지운 끝, 대상 없음에는 뜨지 않는다', () => {
    expect(needsContractReview(old, { ...fr, kind: 'ia_node' }, api)).toBe(
      false,
    );
    expect(needsContractReview(old, fr, { ...api, kind: 'policy_row' })).toBe(
      false,
    );
    expect(needsContractReview(old, { ...fr, deleted: true }, api)).toBe(false);
    expect(needsContractReview(old, fr, { ...api, deleted: true })).toBe(false);
    expect(needsContractReview(old, fr, null)).toBe(false);
  });
});
