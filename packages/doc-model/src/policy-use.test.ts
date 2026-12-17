import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { checkDocument } from './json.ts';
import {
  addCommonPolicy,
  COMMON_POLICY_TABLE_TITLE,
} from './policy-common-commands.ts';
import { setPolicyCell } from './policy-cell-commands.ts';
import { renamePolicyColumn } from './policy-column-commands.ts';
import { deletePolicyRows, setPolicyRowHeight } from './policy-row-commands.ts';
import { selectPolicyTableTitles } from './policy-selectors.ts';
import {
  policyRowChanges,
  policyRowSeen,
  policyRowState,
  selectPolicyRows,
} from './policy-snapshot.ts';
import { newDoc as newPolicyDoc, setup, table } from './policy-test-fixture.ts';
import { policiesOf, selectScreenSpec } from './screen-spec.ts';
import { addFeatureSpec } from './screen-spec-commands.ts';
import {
  acknowledgePolicyUse,
  addPolicyUse,
  removePolicyUse,
} from './policy-use-commands.ts';
import { deleteScreenNodes } from './screens-commands.ts';
import { ORIGIN, setup as screens } from './screens-test-fixture.ts';

/** "공통 정책" 표의 `내용` 열 자리 */
const CONTENT_COLUMN = 2;
const POLICY_DOCUMENT = '0193f5d6-1c1a-7b52-8000-000000000001';

function seenOf(policy: Y.Doc, rowId: string): string {
  const state = policyRowState(policy, rowId);
  if (!state) {
    throw new Error('정책 행이 없다');
  }
  return policyRowSeen(state);
}

/** 화면 설계 문서의 참조마다 "변경 확인 필요"인지 */
function pending(doc: Y.Doc, policy: Y.Doc, owner: string): boolean[] {
  return policiesOf(selectScreenSpec(doc), owner).map((use) => {
    const state = policyRowState(policy, use.policyRow);
    return state !== null && policyRowChanges(use.seen, state).length > 0;
  });
}

describe('공통 정책 원본 행 (SP-6)', () => {
  it('새 정책은 "공통 정책" 표 끝에 정책명만 채운 행으로 생긴다. 표가 없으면 만든다', () => {
    const policy = newPolicyDoc();
    const first = addCommonPolicy(policy, ' 비밀번호 규칙 ', ORIGIN);
    const second = addCommonPolicy(policy, '휴면 계정');
    const tables = selectPolicyTableTitles(policy);
    expect(tables.map((each) => each.title)).toEqual([
      COMMON_POLICY_TABLE_TITLE,
    ]);
    const view = table(policy, tables[0]!.id);
    expect(view.columns.map((column) => column.title)).toEqual([
      '정책 코드',
      '정책명',
      '내용',
      '적용 범위',
      '예외',
      '결정 이유',
    ]);
    expect(view.rows.map((row) => row.id)).toEqual([first, second]);
    expect(policyRowState(policy, first!)?.name).toBe('비밀번호 규칙');
    expect(checkDocument(policy, 'policy').ok).toBe(true);
  });

  it('다른 표만 있으면 그 위에 "공통 정책" 표를 만든다', () => {
    const { doc, tableId } = setup(1);
    addCommonPolicy(doc, '정책');
    const titles = selectPolicyTableTitles(doc).map((each) => each.title);
    expect(titles).toEqual(['회원', COMMON_POLICY_TABLE_TITLE]);
    expect(table(doc, tableId).rows).toHaveLength(1);
  });

  it('`기존 정책 연결` 후보는 모든 표의 행을 표 순서대로 낸다', () => {
    const { doc, rowIds } = setup(2);
    const common = addCommonPolicy(doc, '공통');
    expect(selectPolicyRows(doc).map((row) => row.rowId)).toEqual([
      ...rowIds,
      common,
    ]);
  });
});

describe('공통 정책 참조 · 변경 확인 (SP-9)', () => {
  it('행이 바뀌면 참조마다 확인 필요, 하나 확인, 다시 바뀌면 모두 다시 확인 대상', () => {
    const { doc, button, frameA } = screens();
    const policy = newPolicyDoc();
    const row = addCommonPolicy(policy, '비밀번호 규칙')!;
    const feature = addFeatureSpec(doc, frameA, { name: '로그인' }, ORIGIN)!;
    const input = {
      policyDocument: POLICY_DOCUMENT,
      policyRow: row,
      seen: seenOf(policy, row),
    };
    const onFeature = addPolicyUse(doc, feature, input, ORIGIN)!;
    expect(addPolicyUse(doc, button, input, ORIGIN)).not.toBeNull();
    expect(addPolicyUse(doc, button, input, ORIGIN)).toBeNull();
    expect([
      ...pending(doc, policy, feature),
      ...pending(doc, policy, button),
    ]).toEqual([false, false]);

    const content = policyRowState(policy, row)!.columns[CONTENT_COLUMN]!.id;
    setPolicyCell(policy, { rowId: row, columnId: content }, '8자 이상');
    expect([
      ...pending(doc, policy, feature),
      ...pending(doc, policy, button),
    ]).toEqual([true, true]);
    const [use] = policiesOf(selectScreenSpec(doc), feature);
    expect(policyRowChanges(use!.seen, policyRowState(policy, row)!)).toEqual([
      { columnId: content, title: '내용', before: '', after: '8자 이상' },
    ]);

    acknowledgePolicyUse(doc, onFeature, seenOf(policy, row), ORIGIN);
    expect([
      ...pending(doc, policy, feature),
      ...pending(doc, policy, button),
    ]).toEqual([false, true]);

    setPolicyCell(policy, { rowId: row, columnId: content }, '10자 이상');
    expect([
      ...pending(doc, policy, feature),
      ...pending(doc, policy, button),
    ]).toEqual([true, true]);
  });

  it('행 높이 · 열 이름만 바뀌면 확인 필요가 아니다', () => {
    const policy = newPolicyDoc();
    const row = addCommonPolicy(policy, '규칙')!;
    const seen = seenOf(policy, row);
    const [, name] = policyRowState(policy, row)!.columns;
    const ROW_HEIGHT = 80;
    setPolicyRowHeight(policy, row, ROW_HEIGHT);
    renamePolicyColumn(policy, name!.id, '이름');
    expect(policyRowChanges(seen, policyRowState(policy, row)!)).toEqual([]);
  });

  it('지운 요소의 참조는 빠지고, 참조를 떼면 목록에서 사라진다. 원본 행이 지워지면 상태가 없다', () => {
    const { doc, button } = screens();
    const policy = newPolicyDoc();
    const row = addCommonPolicy(policy, '규칙')!;
    const id = addPolicyUse(
      doc,
      button,
      { policyDocument: POLICY_DOCUMENT, policyRow: row, seen: '{}' },
      ORIGIN,
    )!;
    expect(removePolicyUse(doc, id, ORIGIN)).toBe(true);
    expect(policiesOf(selectScreenSpec(doc), button)).toEqual([]);
    addPolicyUse(
      doc,
      button,
      { policyDocument: POLICY_DOCUMENT, policyRow: row, seen: '{}' },
      ORIGIN,
    );
    deleteScreenNodes(doc, [button], ORIGIN);
    expect(selectScreenSpec(doc).policies).toEqual([]);

    deletePolicyRows(policy, [row]);
    expect(policyRowState(policy, row)).toBeNull();
  });
});
