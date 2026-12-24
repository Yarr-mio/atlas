import { describe, expect, it } from 'vitest';
import {
  qaTcApplyFormat,
  qaTcFormatCaret,
  qaTcFormatBlocks,
  qaTcFormatSpans,
} from './qa-tc-cell-format';
import { qaTcDateInput } from './qa-tc-date';
import {
  QA_TC_TEXT_LABEL,
  qaTcSlashBestIndex,
  qaTcSlashItems,
  slashQuery,
} from './qa-tc-slash';
import { qaTcUrlHref } from './qa-tc-url';

describe('TC 슬래시 메뉴', () => {
  it('빈 검색은 텍스트 서식과 칸 종류를 모두 준다', () => {
    const labels = qaTcSlashItems('', false).map((item) => item.label);
    expect(labels).toContain('글머리 목록');
    expect(labels).toContain('Status');
    expect(labels).toContain('Person');
    expect(labels).not.toContain('page');
    expect(labels.filter((label) => label === QA_TC_TEXT_LABEL)).toEqual([]);
  });

  it('열 제목은 칸 종류만 준다', () => {
    const labels = qaTcSlashItems('', true).map((item) => item.label);
    expect(labels).toEqual([
      QA_TC_TEXT_LABEL,
      'Status',
      'Select',
      'Person',
      'Date',
      'URL',
    ]);
  });

  it('Enter로 고를 항목은 이름이 검색어로 시작하는 것을 우선한다', () => {
    const best = (query: string) => {
      const items = qaTcSlashItems(query, false);
      return items[qaTcSlashBestIndex(items, query)]?.label;
    };
    expect(best('u')).toBe('URL');
    expect(best('굵')).toBe('굵게');
    expect(best('s')).toBe('Status');
    expect(best('b')).toBe('글머리 목록');
    expect(best('')).toBe('글머리 목록');
  });

  it('슬래시 검색어를 읽는다', () => {
    expect(slashQuery('/Person')).toBe('person');
    expect(slashQuery('할 일')).toBeNull();
  });
});

describe('TC 칸 서식과 주소', () => {
  it('굵게 서식은 기호 사이에 빈칸을 둔다', () => {
    expect(qaTcApplyFormat('bold')).toBe('**  **');
    expect(qaTcFormatCaret('**  **')).toBe(3);
    expect(qaTcApplyFormat('italic')).toBe('*  *');
    expect(qaTcApplyFormat('strike')).toBe('~~  ~~');
  });

  it('기호를 붙여 쓴 굵게와 기울임을 가른다', () => {
    expect(qaTcFormatSpans('****로그인 항목')).toEqual([
      { text: '로그인 항목', bold: true },
    ]);
    expect(qaTcFormatSpans('**로그인 항목**')).toEqual([
      { text: '로그인 항목', bold: true },
    ]);
    expect(qaTcFormatSpans('*로그인 항목*')).toEqual([
      { text: '로그인 항목', italic: true },
    ]);
    expect(qaTcFormatSpans('~~로그인 항목')).toEqual([
      { text: '로그인 항목', strike: true },
    ]);
    expect(qaTcFormatSpans('**  **')).toEqual([{ text: '**  **' }]);
  });

  it('글머리 목록을 나눈다', () => {
    expect(qaTcFormatBlocks('- 하나\n- 둘')).toEqual([
      { kind: 'bullet', items: ['하나', '둘'] },
    ]);
  });

  it('날짜는 숫자만 받아 구분한다', () => {
    expect(qaTcDateInput('20261102')).toBe('2026-11-02');
    expect(qaTcDateInput('2026.11.02')).toBe('2026.11.02');
    expect(qaTcDateInput('2026-11-02abc')).toBe('2026-11-02');
  });

  it('주소에 https를 붙인다', () => {
    expect(qaTcUrlHref('example.com')).toBe('https://example.com/');
  });
});
