import { describe, expect, it } from 'vitest';
import { DOC_SCHEMA_VERSION } from './document.ts';
import { PLANNING_CONTENT } from './planning-content.ts';
import { POLICY_ROW_LIMIT, PolicyDocumentContent } from './policy.ts';
import { PlanningKind } from './project.ts';

const TABLE = '00000000-0000-4000-8000-000000000001';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

function content(rows: number, deletedRows = 0) {
  const items: Record<string, unknown> = {
    [TABLE]: { type: 'policy_table', title: '표', x: 0, y: 0, pos: 'a0' },
  };
  for (let i = 0; i < rows + deletedRows; i += 1) {
    items[uuid(i + 2)] = {
      type: 'policy_row',
      table: TABLE,
      pos: `a${i}`,
      [`cell:${TABLE}`]: '값',
      ...(i >= rows ? { deleted: true } : {}),
    };
  }
  return { meta: { schemaVersion: DOC_SCHEMA_VERSION }, items, links: {} };
}

describe('PolicyDocumentContent', () => {
  it(`살아 있는 정책 행 ${POLICY_ROW_LIMIT}개까지 받고 넘으면 거절한다(지운 행은 세지 않는다)`, () => {
    expect(
      PolicyDocumentContent.safeParse(content(POLICY_ROW_LIMIT, 3)).success,
    ).toBe(true);
    expect(
      PolicyDocumentContent.safeParse(content(POLICY_ROW_LIMIT + 1)).success,
    ).toBe(false);
  });

  it('표 · 열 · 병합 모양을 본다', () => {
    const bad = content(1);
    bad.items[uuid(99)] = {
      type: 'policy_column',
      table: 'x',
      title: 1,
      pos: 'b0',
    };
    expect(PolicyDocumentContent.safeParse(bad).success).toBe(false);
  });

  it('관계선: 종류 · 두 끝 · 이름을 받고 이름 위치는 0~1만 받는다', () => {
    const good = content(2);
    good.items[uuid(90)] = {
      type: 'policy_relation',
      kind: 'row',
      from: uuid(2),
      to: uuid(3),
      title: '참조',
      bendX: 12,
      bendY: -4,
      labelAt: 0.3,
      pos: 'c0',
    };
    expect(PolicyDocumentContent.safeParse(good).success).toBe(true);

    const bad = content(2);
    bad.items[uuid(90)] = {
      type: 'policy_relation',
      kind: 'column',
      from: uuid(2),
      to: uuid(3),
      title: '',
      labelAt: 2,
      pos: 'c0',
    };
    expect(PolicyDocumentContent.safeParse(bad).success).toBe(false);
  });

  it('정책 정의표만 정책 검증을 쓴다', () => {
    expect(PLANNING_CONTENT.policy).toBe(PolicyDocumentContent);
    const others = Object.entries(PLANNING_CONTENT).filter(
      ([kind]) => kind !== PlanningKind.enum.policy,
    );
    for (const [kind, schema] of others) {
      expect(schema, kind).not.toBe(PolicyDocumentContent);
    }
  });
});
