import { describe, expect, it } from 'vitest';
import {
  mouseSection,
  selectionSection,
  type ShortcutSection,
  toolSection,
} from '@/editors/design-canvas/commands/lib/shortcut-table';

const keysOf = (section: ShortcutSection, label: string) =>
  section.rows.find((row) => row.label === label)?.keys;

describe('단축키 표 (CV-27)', () => {
  it('도구: 화살표는 Shift+L과 A, 손은 H와 Space(누르는 동안)를 적는다 (CV-1)', () => {
    expect(keysOf(toolSection(true), '화살표')).toBe('⇧L · A');
    expect(keysOf(toolSection(false), '화살표')).toBe('Shift+L · A');
    expect(keysOf(toolSection(false), '손')).toBe('H · Space(누르는 동안)');
  });

  it('커서챗 `/`를 적는다 (CM-10)', () => {
    expect(keysOf(toolSection(true), '한마디 남기기')).toBe('/');
    expect(keysOf(toolSection(false), '한마디 남기기')).toBe('/');
  });

  it('고르기: Enter 안쪽 · Shift+Enter 부모 선택을 적는다 (CV-11)', () => {
    expect(keysOf(selectionSection(true), '안쪽 선택')).toBe('Enter');
    expect(keysOf(selectionSection(true), '부모 선택')).toBe('⇧Enter');
    expect(keysOf(selectionSection(false), '부모 선택')).toBe('Shift+Enter');
  });

  it('마우스: ⌘/Ctrl+누르기로 그룹 안 레이어를 바로 집는다 (CV-11)', () => {
    expect(keysOf(mouseSection(true), '그룹 안 레이어 바로 집기')).toBe(
      '⌘+누르기',
    );
    expect(keysOf(mouseSection(false), '그룹 안 레이어 바로 집기')).toBe(
      'Ctrl+누르기',
    );
  });
});
