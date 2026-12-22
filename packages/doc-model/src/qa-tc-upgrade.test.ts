import { describe, expect, it } from 'vitest';
import { defaultQaTcContent, qaTcDocFromContent } from './qa-tc-import.ts';
import { itemsOf } from './structure.ts';
import { projectQaTc, QaTcKey } from './qa-tc-structure.ts';
import { upgradeQaTcDoc } from './qa-tc-upgrade.ts';

describe('upgradeQaTcDoc', () => {
  it('종류가 없는 열을 텍스트로 채운다', () => {
    const content = defaultQaTcContent();
    const doc = qaTcDocFromContent(content);
    const columnId = content.sheets[0]?.columns[0]?.id;
    if (!columnId) {
      throw new Error('column');
    }
    itemsOf(doc).get(columnId)?.delete(QaTcKey.TypeName);
    expect(upgradeQaTcDoc(doc)).toBe(true);
    expect(projectQaTc(doc).sheets[0]?.columns[0]?.type).toBe('text');
  });
});
