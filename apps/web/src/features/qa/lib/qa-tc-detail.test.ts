import { defaultQaTcContent } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import {
  liveQaTcRow,
  qaTcOpenLabel,
  qaTcPanelTitle,
} from '@/features/qa/lib/qa-tc-detail';

describe('liveQaTcRow', () => {
  it('시트와 행 ID로 살아 있는 행을 찾고 없으면 null이다', () => {
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const row = sheet.rows[0]!;
    expect(liveQaTcRow(content, sheet.id, row.id)?.row.id).toBe(row.id);
    expect(liveQaTcRow(content, sheet.id, crypto.randomUUID())).toBeNull();
    expect(liveQaTcRow(content, crypto.randomUUID(), row.id)).toBeNull();
  });
});

describe('qaTcOpenLabel', () => {
  it('빈 이름은 행 번호로 상세 보기 이름을 만든다', () => {
    expect(qaTcOpenLabel('', 0)).toBe('1 상세 보기');
    expect(qaTcOpenLabel('TC1', 0)).toBe('TC1 상세 보기');
  });
});

describe('qaTcPanelTitle', () => {
  it('없는 행은 삭제 안내 제목이다', () => {
    expect(qaTcPanelTitle(null)).toBe('삭제된 테스트 케이스입니다');
  });
});
