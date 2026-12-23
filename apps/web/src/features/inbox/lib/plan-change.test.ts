import type { ChangeNoticeItem } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  planChangeContracts,
  type PlanChangeTarget,
  planChangeItems,
  planChangeNotes,
  planChangeTitle,
} from '@/features/inbox/lib/plan-change';

const FR = {
  itemKey: '0193f6b0-0000-7000-8000-0000000000f1',
  code: 'FR-01',
  label: '공고 저장',
  kind: 'requirement',
  contracts: [],
} satisfies ChangeNoticeItem;
const SCREEN = {
  itemKey: '0193f6b0-0000-7000-8000-0000000000f2',
  code: null,
  label: '저장 목록',
  kind: 'screen',
  contracts: [],
} satisfies ChangeNoticeItem;

const TAG: PlanChangeTarget = {
  type: 'plan_change',
  projectKey: 'ATLAS',
  documentId: '0193f6b0-0000-7000-8000-000000000003',
  documentKind: 'prd',
  event: 'tag',
  fromLabel: '1.1.0',
  label: '1.2.0',
  versionId: '0193f6b0-0000-7000-8000-000000000004',
  changeSummary: '저장 버튼을 상세 하단으로 옮김',
  changeReason: '못 찾은 사례 3건',
  restoreReason: null,
  approved: false,
  items: [FR],
  response: {
    acknowledgedAt: null,
    appliedAt: null,
    scheduleImpactNote: null,
  },
};
const RESTORE: PlanChangeTarget = {
  ...TAG,
  event: 'restore',
  fromLabel: '1.0.3',
  label: '1.0.2',
  restoreReason: '출시 범위 축소',
};

describe('기획 변경 항목 문구 (C17)', () => {
  it('태그: 버전 · 이어진 항목 / 변경 노트 두 줄', () => {
    expect(planChangeTitle(TAG)).toBe('PRD v1.2.0 · FR-01 공고 저장');
    expect(planChangeItems(TAG)).toBeNull();
    expect(planChangeNotes(TAG)).toEqual([
      '저장 버튼을 상세 하단으로 옮김',
      '이유: 못 찾은 사례 3건',
    ]);
  });

  it('이어진 항목이 여럿이면 제목은 첫 항목과 수, 아래 줄에 모두', () => {
    const target = { ...TAG, items: [FR, SCREEN] };
    expect(planChangeTitle(target)).toBe('PRD v1.2.0 · FR-01 공고 저장 외 1');
    expect(planChangeItems(target)).toBe('FR-01 공고 저장 · 저장 목록');
  });

  it('이어진 엔드포인트 · 테이블은 그 항목 옆에, 항목이 하나면 항목 이름 없이 (AC-CD-18)', () => {
    const contract = {
      documentId: '0193f6b0-0000-7000-8000-0000000000c1',
      itemKey: '0193f6b0-0000-7000-8000-0000000000c2',
      kind: 'endpoint' as const,
      label: 'POST /saves',
      devDocId: '0193f6b0-0000-7000-8000-0000000000c3',
    };
    const linked = { ...FR, contracts: [contract] };
    const { itemKey, contracts } = linked;
    expect(planChangeContracts(TAG)).toEqual([]);
    expect(planChangeContracts({ ...TAG, items: [linked] })).toEqual([
      { itemKey, source: null, contracts },
    ]);
    expect(planChangeContracts({ ...TAG, items: [linked, SCREEN] })).toEqual([
      { itemKey, source: 'FR-01', contracts },
    ]);
  });

  it('복원: 어디서 어디로와 사유만. 그 버전의 옛 변경 노트는 보이지 않는다(AC-CD-10)', () => {
    expect(planChangeTitle(RESTORE)).toBe(
      'PRD v1.0.3 → v1.0.2로 되돌림 · FR-01 공고 저장',
    );
    expect(planChangeNotes(RESTORE)).toEqual(['사유: 출시 범위 축소']);
    expect(planChangeNotes({ ...RESTORE, restoreReason: null })).toEqual([]);
    expect(
      planChangeTitle({
        ...RESTORE,
        fromLabel: null,
        label: '1.0.0',
        items: [],
      }),
    ).toBe('PRD v1.0.0으로 되돌림');
  });
});
