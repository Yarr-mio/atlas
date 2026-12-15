import {
  addIaNode,
  ensureSchemaVersion,
  seedIa,
  selectIaNodes,
} from '@polaris/doc-model';
import { useRef } from 'react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  insideCanvas,
  PanelLayout,
} from '@/editors/canvas/testing/panel-layout';
import { IaEditor } from '@/editors/ia';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 900 };
/** 패널이 열리면 캔버스가 640px로 좁아진다(브리핑 O1의 좁은 캔버스) */
const BOX = { width: 1000, height: 760 };
const SIBLINGS = ['형제 1', '형제 2', '형제 3', '형제 4'];

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={BOX}>
      <PanelLayout>
        <IaEditor doc={doc} undoOrigin={undoOrigin} />
      </PanelLayout>
    </div>
  );
}

function seeded(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedIa(doc, '알림톡');
  return doc;
}

/** 알림톡 > (홈 > 공지, 마이) */
function tree(): Y.Doc {
  const doc = seeded();
  const root = selectIaNodes(doc)[0]!.id;
  const home = addIaNode(doc, { parent: root, title: '홈' })!;
  addIaNode(doc, { parent: root, title: '마이' });
  addIaNode(doc, { parent: home, title: '공지' });
  return doc;
}

const nodeOf = (screen: { getByRole: typeof page.getByRole }, title: string) =>
  screen.getByRole('group', { name: `${title} 항목`, exact: true });
const nameField = () => page.getByRole('textbox', { name: '항목 이름' });

describe('IA 화면 · 모양', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('패널이 열린 채 형제 4개를 연달아 더해도 계층도 전체가 캔버스 안에 있다(결정 3 · O1)', async () => {
    const doc = seeded();
    const screen = await render(<Editor doc={doc} />);
    const scope = screen.getByTestId('editor').element();
    for (const [index, title] of SIBLINGS.entries()) {
      if (index === 0) {
        await screen.getByRole('button', { name: '하위 항목' }).click();
      } else {
        await nodeOf(screen, '알림톡').click();
        await screen.getByRole('button', { name: '항목', exact: true }).click();
      }
      await expect.element(nameField()).toHaveFocus();
      await userEvent.keyboard(title);
      await expect.element(nodeOf(screen, title)).toBeVisible();
    }

    for (const title of SIBLINGS) {
      await expect
        .poll(() => insideCanvas(nodeOf(screen, title).element(), scope))
        .toBe(true);
    }
  });

  it('직접 확대한 뒤 오른쪽 끝 항목을 고르면 패널이 열려도 그 항목이 보인다(결정 3 · 공통 캔버스)', async () => {
    const screen = await render(<Editor doc={tree()} />);
    const scope = screen.getByTestId('editor').element();
    await expect.element(nodeOf(screen, '마이')).toBeVisible();
    await screen.getByRole('button', { name: '확대' }).click();
    await expect
      .element(screen.getByLabelText('확대 비율'))
      .not.toHaveTextContent('100%');

    await nodeOf(screen, '마이').click();
    await expect.element(nameField()).toHaveValue('마이');
    await expect
      .poll(() => insideCanvas(nodeOf(screen, '마이').element(), scope))
      .toBe(true);
  });

  it('항목은 구분과 상관없이 흰 상자이고 외부 연동만 점선이다(IA-3 · 결정 5)', async () => {
    const doc = tree();
    const screen = await render(<Editor doc={doc} />);
    const looks = ['알림톡', '홈', '마이', '공지'].map((title) => {
      const style = getComputedStyle(nodeOf(screen, title).element());
      return `${style.backgroundColor} ${style.borderStyle}`;
    });
    expect(new Set(looks).size).toBe(1);
    expect(looks[0]).toContain('solid');

    await nodeOf(screen, '마이').click();
    await screen.getByRole('combobox', { name: '구분' }).click();
    await screen.getByRole('option', { name: '외부 연동' }).click();
    await expect
      .poll(
        () => getComputedStyle(nodeOf(screen, '마이').element()).borderStyle,
      )
      .toBe('dashed');
  });
});
