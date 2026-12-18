import {
  addFeatureSpec,
  addPolicyRow,
  addPolicyTable,
  addPolicyUse,
  COMMON_POLICY_TABLE_TITLE,
  ensureSchemaVersion,
  policiesOf,
  selectPolicyRows,
  selectPolicyTable,
  selectPolicyTableTitles,
  selectScreenSpec,
  setPolicyCell,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import * as Y from 'yjs';
import { NEW_POLICY_UNDO_NOTICE } from '@/editors/design-canvas/panel/linked-spec/lib/new-policy-undo';
import { waitForNode } from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import {
  BUTTON,
  panelOf,
  pick,
  seedPanelDoc,
} from '@/editors/design-canvas/testing/panel-fixture';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };
const POLICY_DOCUMENT = '00000000-0000-4000-8000-0000000000bb';
const BUTTON_POINT = { x: 10, y: 10 };
/** "회원" 표 열 자리: 정책 코드 · 정책명 · 세부 항목 */
const CODE = 0;
const NAME = 1;
const DETAIL = 2;
const PASSWORD = 'POL-01 · 비밀번호 규칙';

/** 정책 정의표: "회원" 표, POL-01 비밀번호 규칙 */
function policyDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const { tableId, rowId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  addPolicyRow(doc, tableId);
  const columns = selectPolicyTable(doc, tableId)!.columns;
  const cell = (index: number) => ({
    rowId: rowId!,
    columnId: columns[index]!.id,
  });
  setPolicyCell(doc, cell(CODE), 'POL-01');
  setPolicyCell(doc, cell(NAME), '비밀번호 규칙');
  return {
    doc,
    edit: (text: string) => setPolicyCell(doc, cell(DETAIL), text),
  };
}

async function open() {
  const policy = policyDoc();
  const { screen, docs, seeded } = await renderCollabDesignCanvas(
    (doc) => {
      const base = seedPanelDoc(doc);
      const feature = addFeatureSpec(doc, base.frameA, { name: '로그인' })!;
      return { ...base, feature };
    },
    ['a'],
    {
      policy: { documentId: POLICY_DOCUMENT, doc: policy.doc, synced: true },
    },
  );
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded.button);
  return { doc: docs[0]!, policy, seeded, scope };
}

async function expandSpec(scope: Locator) {
  const toggle = panelOf(scope).getByRole('button', { name: '연결 명세' });
  await toggle.click();
  return panelOf(scope).getByRole('region', { name: '연결 명세' });
}

async function referExisting(group: Locator) {
  await group.getByRole('button', { name: '정책 추가' }).click();
  await group
    .getByRole('list', { name: '정책 후보' })
    .getByRole('button', { name: new RegExp(PASSWORD) })
    .click();
  return group.getByRole('listitem', { name: `공통 정책 ${PASSWORD}` });
}

async function createPolicy(group: Locator, name: string) {
  await group.getByRole('button', { name: '정책 추가' }).click();
  await group
    .getByRole('textbox', { name: '정책 찾기 · 새 정책 이름' })
    .fill(name);
  await group.getByRole('button', { name: '새 정책 만들기' }).click();
  return group.getByRole('listitem', { name: `공통 정책 ${name}` });
}

const featureGroup = (spec: Locator) =>
  spec
    .getByRole('listitem', { name: '기능 로그인' })
    .getByRole('region', { name: '적용 정책' });

describe('연결 명세 공통 정책 (SP-6 · SP-9 · AC-PE-12 · 13)', () => {
  useViewport(VIEWPORT);

  it('기존 정책을 요소 · 기능에 달고, 행이 바뀌면 둘 다 확인 필요, 하나만 확인, 다시 바뀌면 모두 다시', async () => {
    const { doc, policy, seeded, scope } = await open();
    await pick(scope, seeded.button, BUTTON_POINT);
    const spec = await expandSpec(scope);
    const onElement = await referExisting(
      spec.getByRole('region', { name: '공통 정책' }),
    );
    await expect.element(onElement).toBeVisible();

    await pick(scope, seeded.frameA);
    await spec.getByRole('button', { name: '로그인' }).click();
    const onFeature = await referExisting(featureGroup(spec));
    await expect.element(onFeature).toBeVisible();
    expect(policiesOf(selectScreenSpec(doc), seeded.feature)).toHaveLength(1);

    policy.edit('8자 이상');
    await expect.element(onFeature.getByText('변경 확인 필요')).toBeVisible();
    const changes = onFeature.getByRole('definition');
    await expect.element(changes.first()).toHaveTextContent('(빈 칸)');
    await expect.element(changes.last()).toHaveTextContent('8자 이상');
    await onFeature.getByRole('button', { name: '검토 확인' }).click();
    await expect
      .element(onFeature.getByText('변경 확인 필요'))
      .not.toBeInTheDocument();

    await pick(scope, seeded.button, BUTTON_POINT);
    const element = spec.getByRole('listitem', {
      name: `공통 정책 ${PASSWORD}`,
    });
    await expect.element(element.getByText('변경 확인 필요')).toBeVisible();

    policy.edit('10자 이상');
    await expect.element(element.getByText('변경 확인 필요')).toBeVisible();
    await pick(scope, seeded.frameA);
    await spec.getByRole('button', { name: '로그인' }).click();
    await expect
      .element(featureGroup(spec).getByText('변경 확인 필요'))
      .toBeVisible();
  });

  it('새 정책은 정책 정의표 "공통 정책" 표에 행으로 생기고 그 행을 참조한다', async () => {
    const { policy, seeded, scope } = await open();
    await pick(scope, seeded.button, BUTTON_POINT);
    const spec = await expandSpec(scope);
    const group = spec.getByRole('region', { name: '공통 정책' });
    await expect.element(await createPolicy(group, '휴면 계정')).toBeVisible();
    expect(
      selectPolicyTableTitles(policy.doc).map((table) => table.title),
    ).toEqual(['회원', COMMON_POLICY_TABLE_TITLE]);
    await expect
      .element(group.getByRole('button', { name: '공통 정책 가져오기' }))
      .not.toBeInTheDocument();
  });

  it('새 정책 참조를 ⌘Z로 되돌리면 안내가 뜨고 정책 정의표의 행은 남는다', async () => {
    const { policy, seeded, scope } = await open();
    await pick(scope, seeded.button, BUTTON_POINT);
    const spec = await expandSpec(scope);
    const created = await createPolicy(
      spec.getByRole('region', { name: '공통 정책' }),
      '알림 수신 동의',
    );
    await expect.element(created).toBeVisible();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(created).not.toBeInTheDocument();
    await expect.element(scope.getByText(NEW_POLICY_UNDO_NOTICE)).toBeVisible();
    expect(
      selectPolicyTableTitles(policy.doc).map((table) => table.title),
    ).toEqual(['회원', COMMON_POLICY_TABLE_TITLE]);
    expect(selectPolicyRows(policy.doc).map((row) => row.name)).toContain(
      '알림 수신 동의',
    );
  });

  it('기존 정책 참조를 ⌘Z로 되돌릴 때는 안내가 없다', async () => {
    const { seeded, scope } = await open();
    await pick(scope, seeded.button, BUTTON_POINT);
    const spec = await expandSpec(scope);
    const linked = await referExisting(
      spec.getByRole('region', { name: '공통 정책' }),
    );
    await expect.element(linked).toBeVisible();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(linked).not.toBeInTheDocument();
    await expect
      .element(scope.getByText(NEW_POLICY_UNDO_NOTICE))
      .not.toBeInTheDocument();
  });

  it('정책 정의표를 열지 않은 곳에서는 참조 내용 대신 안내가 보이고 `정책 추가`가 꺼진다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas((doc) => {
      const base = seedPanelDoc(doc);
      addPolicyUse(doc, base.button, {
        policyDocument: POLICY_DOCUMENT,
        policyRow: crypto.randomUUID(),
        seen: '{}',
      });
      return base;
    });
    const scope = screen.getByTestId('a');
    await waitForNode(scope.element(), seeded.button);
    await pick(scope, seeded.button, {
      x: BUTTON.width / 2,
      y: BUTTON.height / 2,
    });
    const spec = await expandSpec(scope);
    await expect
      .element(spec.getByRole('button', { name: '정책 추가' }))
      .toBeDisabled();
    await expect
      .element(
        spec.getByText(
          '정책 정의표를 열지 않아 공통 정책 내용을 볼 수 없습니다.',
        ),
      )
      .toBeVisible();
  });
});
