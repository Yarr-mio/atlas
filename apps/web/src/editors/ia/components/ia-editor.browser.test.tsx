import {
  addIaLink,
  addIaNode,
  ensureSchemaVersion,
  NEW_IA_NODE_TITLE,
  seedIa,
  selectIaLinks,
  selectIaNodes,
} from '@polaris/doc-model';
import { useRef, useState } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { IaEditor } from '@/editors/ia';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';
import { UNDO_KEYS } from '@/shared/testing/keys';

const VIEWPORT = { width: 1440, height: 900 };
const BOX = { width: 1400, height: 760 };
const PANEL_WIDTH = 360;
const EVENT = '이벤트';

/** 문서 화면처럼 오른쪽 패널 자리를 둔다(DocumentLayout) */
function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div ref={scope} data-testid="editor" style={{ ...BOX, display: 'flex' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <RightPanelSlotProvider value={slot}>
          <IaEditor doc={doc} undoOrigin={undoOrigin} />
        </RightPanelSlotProvider>
      </div>
      <div ref={setSlot} style={{ width: PANEL_WIDTH }} />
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
function tree() {
  const doc = seeded();
  const root = selectIaNodes(doc)[0]!.id;
  const home = addIaNode(doc, { parent: root, title: '홈' })!;
  const my = addIaNode(doc, { parent: root, title: '마이' })!;
  const notice = addIaNode(doc, { parent: home, title: '공지' })!;
  return { doc, root, home, my, notice };
}

const titles = (doc: Y.Doc) => selectIaNodes(doc).map((node) => node.title);
const nodeOf = (screen: { getByRole: typeof page.getByRole }, title: string) =>
  screen.getByRole('group', { name: `${title} 항목`, exact: true });
const nameField = () => page.getByRole('textbox', { name: '항목 이름' });

describe('IA 편집기', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('빈 IA는 프로젝트 이름의 최상위 항목 하나와 `＋ 하위 항목`이다(IA-1 · AC-PE-01)', async () => {
    const doc = seeded();
    const screen = await render(<Editor doc={doc} />);
    await expect.element(nodeOf(screen, '알림톡')).toBeVisible();
    await expect
      .element(
        screen.getByText('서비스의 메뉴와 화면 구조를 항목으로 추가하세요'),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText('항목 1 · 이동 연결 0'))
      .toBeVisible();
    expect(
      screen.getByRole('toolbar', { name: '캔버스 도구' }).query(),
    ).toBeNull();

    await screen.getByRole('button', { name: '하위 항목' }).click();
    await vi.waitFor(() => expect(titles(doc)).toEqual(['알림톡', '새 항목']));
    await expect.element(nameField()).toHaveFocus();
    await userEvent.keyboard('공고 홈');
    expect(titles(doc)).toEqual(['알림톡', '공고 홈']);
    await expect.element(nodeOf(screen, '공고 홈')).toBeVisible();
  });

  it('도구 모음 `＋ 항목`은 고른 항목의 하위를 만들고, 패널 입력은 바로 반영된다(IA-4 · IA-T)', async () => {
    const { doc, home } = tree();
    const screen = await render(<Editor doc={doc} />);
    await expect
      .element(screen.getByRole('button', { name: '화면에서 가져오기' }))
      .toBeDisabled();
    await nodeOf(screen, '홈').click();
    await screen.getByRole('button', { name: '항목', exact: true }).click();
    await vi.waitFor(() =>
      expect(
        selectIaNodes(doc).find((n) => n.title === NEW_IA_NODE_TITLE),
      ).toMatchObject({
        parent: home,
        kind: 'sub_group',
      }),
    );
    await nameField().fill('');
    await expect
      .element(screen.getByText('항목 이름을 입력하세요'))
      .toBeVisible();
    await nameField().fill(EVENT);

    await screen.getByRole('combobox', { name: '구분' }).click();
    await screen.getByRole('option', { name: '외부 연동' }).click();
    expect(selectIaNodes(doc).find((n) => n.title === EVENT)?.kind).toBe(
      'external',
    );

    await nodeOf(screen, '홈').click();
    await screen.getByRole('combobox', { name: '상위 항목' }).click();
    await expect
      .element(screen.getByRole('option', { name: '이벤트' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('option', { name: '홈' }))
      .not.toBeInTheDocument();
    await screen.getByRole('option', { name: '최상위' }).click();
    expect(selectIaNodes(doc).find((n) => n.id === home)?.parent).toBeNull();
  });

  it('순서 버튼은 형제 순서를 바로 바꾸고 패널은 남는다(IA-6 · AC-PE-05)', async () => {
    const { doc } = tree();
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '마이').click();
    const earlier = screen.getByRole('button', { name: '순서 앞으로' });
    await earlier.click();
    expect(titles(doc)).toEqual(['알림톡', '마이', '홈', '공지']);
    await expect.element(nameField()).toHaveValue('마이');
    await expect.element(earlier).toBeDisabled();
    await screen.getByRole('button', { name: '순서 뒤로' }).click();
    expect(titles(doc)).toEqual(['알림톡', '홈', '공지', '마이']);
    await expect.element(nameField()).toHaveValue('마이');
  });

  it('더블클릭 · F2는 패널 이름 칸을 전체 선택한다(IA-5 · IA+2). Esc는 선택을 푼다(IA-12)', async () => {
    const { doc } = tree();
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '공지').dblClick();
    await expect.element(nameField()).toHaveFocus();
    await userEvent.keyboard('알림');
    expect(titles(doc)).toContain('알림');

    await nodeOf(screen, '홈').click();
    await expect.element(nameField()).toHaveValue('홈');
    await userEvent.keyboard('{F2}');
    await expect.element(nameField()).toHaveFocus();
    await userEvent.keyboard('메인');
    expect(titles(doc)).toContain('메인');

    await nodeOf(screen, '메인').click();
    await userEvent.keyboard('{Escape}');
    await expect.element(nameField()).not.toBeInTheDocument();
  });

  it('패널 입력칸에서 친 Esc · F2는 입력칸 몫이다. 선택이 그대로 남는다(리뷰 #1)', async () => {
    const { doc } = tree();
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '공지').dblClick();
    await expect.element(nameField()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(nameField()).toHaveValue('공지');
    await userEvent.keyboard('{F2}');
    await expect.element(nameField()).toHaveFocus();

    await nodeOf(screen, '공지').click();
    await userEvent.keyboard('{Escape}');
    await expect.element(nameField()).not.toBeInTheDocument();
  });

  it('`이동 연결` → 대상 항목으로 연결을 만들고 패널에서 이름 · 방향 · 도착을 고치고 지운다(IA-8 · IA-9)', async () => {
    const { doc, home, my, notice } = tree();
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '홈').click();
    const link = screen.getByRole('button', { name: '이동 연결', exact: true });
    await link.click();
    await expect.element(link).toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(
        screen.getByText('이동할 대상 항목을 선택하세요', { exact: false }),
      )
      .toBeVisible();
    await nodeOf(screen, '마이').click();

    await vi.waitFor(() => expect(selectIaLinks(doc)).toHaveLength(1));
    expect(selectIaLinks(doc)[0]).toMatchObject({ from: home, to: my });
    await expect.element(link).toHaveAttribute('aria-pressed', 'false');
    await screen.getByRole('textbox', { name: '연결 이름' }).fill('저장');
    await expect
      .element(screen.getByText('저장', { exact: true }))
      .toBeVisible();

    await screen.getByRole('combobox', { name: '방향' }).click();
    await screen.getByRole('option', { name: '양방향 ↔' }).click();
    await screen.getByRole('combobox', { name: '도착' }).click();
    await screen.getByRole('option', { name: '공지' }).click();
    expect(selectIaLinks(doc)[0]).toMatchObject({
      title: '저장',
      direction: 'two_way',
      to: notice,
    });
    await expect
      .element(screen.getByText('항목 4 · 이동 연결 1'))
      .toBeVisible();

    await screen.getByRole('button', { name: '연결 삭제' }).click();
    expect(selectIaLinks(doc)).toEqual([]);
  });

  it('패널 `＋ 추가`로 출발이 정해진 채 대상을 고른다. Esc로 고르기를 푼다', async () => {
    const { doc, my } = tree();
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '마이').click();
    await screen.getByRole('button', { name: '이동 연결 추가' }).click();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(screen.getByText('Esc로 취소', { exact: false }))
      .not.toBeInTheDocument();

    await nodeOf(screen, '마이').click();
    await screen.getByRole('button', { name: '이동 연결 추가' }).click();
    await nodeOf(screen, '공지').click();
    await vi.waitFor(() =>
      expect(selectIaLinks(doc)).toEqual([
        expect.objectContaining({ from: my }),
      ]),
    );
  });

  it('`항목 삭제`는 확인 문구 뒤 지우고 하위는 한 단계 위로 간다. ⌘Z로 돌아온다(IA-7)', async () => {
    const { doc, root, home, my } = tree();
    addIaLink(doc, { from: home, to: my });
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '홈').click();
    await screen.getByRole('button', { name: '항목 삭제' }).click();
    await expect
      .element(
        screen.getByText(
          '‘홈’ 항목과 여기에 연결된 화살표를 삭제합니다. 하위 항목은 한 단계 위로 이동합니다.',
        ),
      )
      .toBeVisible();
    await screen.getByRole('button', { name: '삭제', exact: true }).click();
    expect(titles(doc)).toEqual(['알림톡', '공지', '마이']);
    expect(selectIaNodes(doc)[1]!.parent).toBe(root);
    expect(selectIaLinks(doc)).toEqual([]);

    await userEvent.keyboard(UNDO_KEYS);
    expect(titles(doc)).toEqual(['알림톡', '홈', '공지', '마이']);
    expect(selectIaLinks(doc)).toHaveLength(1);
  });

  it('⌘Z는 내가 만든 항목을 되돌린다', async () => {
    const { doc } = tree();
    const screen = await render(<Editor doc={doc} />);
    await nodeOf(screen, '마이').click();
    await screen.getByRole('button', { name: '항목', exact: true }).click();
    await vi.waitFor(() => expect(titles(doc)).toHaveLength(5));
    await userEvent.keyboard('{Escape}');
    await userEvent.keyboard(UNDO_KEYS);
    expect(titles(doc)).toEqual(['알림톡', '홈', '공지', '마이']);
  });

  it('키 `-` · `+` · `0`으로 축소 · 확대 · 100%로 간다(IA-11)', async () => {
    const { doc } = tree();
    const screen = await render(<Editor doc={doc} />);
    const ratio = screen.getByLabelText('확대 비율');
    await expect.element(nodeOf(screen, '홈')).toBeVisible();
    await userEvent.keyboard('0');
    await expect.element(ratio).toHaveTextContent('100%');
    await userEvent.keyboard('-');
    await expect.element(ratio).not.toHaveTextContent('100%');
    await userEvent.keyboard('0');
    await expect.element(ratio).toHaveTextContent('100%');
    await userEvent.keyboard('+');
    await expect.element(ratio).not.toHaveTextContent('100%');
  });
});
