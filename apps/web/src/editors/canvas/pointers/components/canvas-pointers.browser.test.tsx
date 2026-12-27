import { insertItem, setCanvasRect } from '@polaris/doc-model';
import { CURSOR_CHAT_MAX_LENGTH } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { Canvas, SINGLE_CANVAS_PAGE } from '@/editors/canvas';
import { OWN_CHAT_TEST_ID } from '@/editors/canvas/pointers/components/OwnChatBubble';
import { REMOTE_CHAT_TEST_ID } from '@/editors/canvas/pointers/components/RemotePointers';
import {
  PAIR_VIEWPORT,
  PairLabel,
  type PairView,
  paneOf,
  pointerIn,
  renderPair,
} from '@/editors/canvas/pointers/testing/collab-pair';
import { centerOf, moveTo } from '@/editors/canvas/testing/cursor';
import { zoomPercent } from '@/editors/canvas/testing/zoom';
import { useViewport } from '@/shared/testing/viewport';

/** 15초를 기다리지 않게 줄인다. 실제 시간은 remote-pointers.test.ts가 본다 */
const SHORT_CHAT_MS = vi.hoisted(() => 1500);
vi.mock(
  import('@/editors/canvas/pointers/lib/pointer-config'),
  async (importOriginal) => ({
    ...(await importOriginal()),
    CURSOR_CHAT_VISIBLE_MS: SHORT_CHAT_MS as 15_000,
  }),
);

const { A, B } = PairLabel;
const CARD_AT = { x: 0, y: 0 };
/** 카드 · 막대에 가리지 않는 빈 자리(바탕 왼쪽 위 기준 px) */
const BLANK = { x: 200, y: 120 };
const OTHER_BLANK = { x: 260, y: 160 };
/** 다른 배율로 그린 자리의 반올림 오차(px) */
const TOLERANCE_PX = 2;
const WHEEL_PX = 60;
const ENTER_CODE = 13;
const SETTLE_MS = 500;
const FIELD = '카드 입력칸';
const CHAT_LABEL = '한마디 남기기';

const drawn = vi.fn<(id: string) => void>();
const renderCard = (id: string) => {
  drawn(id);
  return (
    <div data-testid="card" className="h-20 w-60 bg-surface">
      <input aria-label={FIELD} className="nodrag" />
    </div>
  );
};

function seedCard(doc: Y.Doc): void {
  doc.transact(() => {
    const id = crypto.randomUUID();
    insertItem(doc, { id, fields: {} });
    setCanvasRect(doc, id, CARD_AT);
  });
}

const openCanvas = async (pageOf: (view: PairView) => string) => {
  const opened = await renderPair(seedCard, (view) => (
    <Canvas doc={view.doc} renderNode={renderCard} pointerPage={pageOf(view)} />
  ));
  for (const label of [A, B]) {
    await expect.element(cardIn(label)).toBeVisible();
  }
  return opened;
};
const openSamePage = () => openCanvas(() => SINGLE_CANVAS_PAGE);

const cardIn = (label: PairLabel) =>
  page.getByTestId(label).getByTestId('card');
const chatInput = () => page.getByRole('textbox', { name: CHAT_LABEL });
const ownChat = () => page.getByTestId(A).getByTestId(OWN_CHAT_TEST_ID);
const remoteChat = () => page.getByTestId(B).getByTestId(REMOTE_CHAT_TEST_ID);

/** 포인터 소식이 상대에게 닿고도 남는 시간 */
const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

const zoomIn = (label: PairLabel) =>
  zoomPercent(
    page
      .getByTestId(label)
      .getByRole('status', { name: '확대 비율' })
      .element(),
  );

/** b 화면의 a 포인터가 카드 가운데를 가리키는지 */
function expectAtCardCenter(): void {
  const pointer = pointerIn(B).element().getBoundingClientRect();
  const center = centerOf(cardIn(B).element());
  expect(Math.abs(pointer.x - center.x)).toBeLessThan(TOLERANCE_PX);
  expect(Math.abs(pointer.y - center.y)).toBeLessThan(TOLERANCE_PX);
}

async function openChat(): Promise<void> {
  await paneOf(A).hover({ position: BLANK });
  await userEvent.keyboard('/');
  await expect.element(chatInput()).toHaveFocus();
}

describe('팀원 마우스 포인터 (CM-9)', () => {
  useViewport(PAIR_VIEWPORT);

  it('배율이 달라도 같은 자리를 이름표와 함께 가리키고, 내 화면에는 그리지 않는다', async () => {
    await openSamePage();
    const before = zoomIn(B);
    await page.getByTestId(B).getByRole('button', { name: '축소' }).click();
    await expect.poll(() => zoomIn(B)).toBeLessThan(before);
    expect(zoomIn(A)).toBe(before);

    await moveTo(paneOf(A), centerOf(cardIn(A).element()));
    await expect.element(pointerIn(B)).toMatchTextContent('팀원');
    await vi.waitFor(expectAtCardCenter);
    expect(pointerIn(A).elements()).toHaveLength(0);
    expect(pointerIn(B).element().closest('[aria-hidden]')).not.toBeNull();
  });

  it('포인터가 멈춰 있어도 화면을 옮기면 가리키는 자리가 바뀐다', async () => {
    await openSamePage();
    await paneOf(A).hover({ position: BLANK });
    await expect.element(pointerIn(B)).toBeInTheDocument();
    const before = pointerIn(B).element().getBoundingClientRect();
    paneOf(A)
      .element()
      .dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: WHEEL_PX,
          bubbles: true,
          cancelable: true,
        }),
      );
    await expect
      .poll(() => pointerIn(B).element().getBoundingClientRect().y)
      .toBeGreaterThan(before.y);
  });

  it('캔버스를 벗어나거나 탭이 가려지면 사라진다', async () => {
    await openSamePage();
    await paneOf(A).hover({ position: BLANK });
    await expect.element(pointerIn(B)).toBeInTheDocument();
    await paneOf(B).hover({ position: BLANK });
    await expect.element(pointerIn(B)).not.toBeInTheDocument();
    await expect.element(pointerIn(A)).toBeInTheDocument();

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    await expect.element(pointerIn(A)).not.toBeInTheDocument();
    hidden.mockRestore();
  });

  it('다른 페이지를 보는 팀원에게는 보이지 않는다', async () => {
    await openCanvas(({ label }) => label);
    await paneOf(A).hover({ position: BLANK });
    await settle();
    expect(pointerIn(B).elements()).toHaveLength(0);
  });

  it('포인터가 움직여도 캔버스 항목을 다시 그리지 않고, 클릭을 막지 않는다', async () => {
    await openSamePage();
    await paneOf(A).hover({ position: BLANK });
    await expect.element(pointerIn(B)).toBeInTheDocument();
    drawn.mockClear();
    const before = pointerIn(B).element().getBoundingClientRect();
    await paneOf(A).hover({ position: OTHER_BLANK });
    await expect
      .poll(() => pointerIn(B).element().getBoundingClientRect().x)
      .toBeGreaterThan(before.x);
    expect(drawn).not.toHaveBeenCalled();

    const at = pointerIn(B).element().getBoundingClientRect();
    expect(document.elementFromPoint(at.x + 1, at.y + 1)).toBe(
      paneOf(B).element(),
    );
  });
});

describe('커서챗 (CM-10 · CM+5)', () => {
  useViewport(PAIR_VIEWPORT);
  beforeEach(() => drawn.mockClear());

  it('`/`로 열어 Enter로 보내면 두 화면에 글자 그대로 보이고, 시간이 지나면 사라진다', async () => {
    const { doc } = await openSamePage();
    const changed = vi.fn();
    doc.on('update', changed);
    await openChat();
    await expect.element(chatInput()).toHaveValue('');
    await expect
      .element(chatInput())
      .toHaveAttribute('maxlength', String(CURSOR_CHAT_MAX_LENGTH));
    await userEvent.keyboard('<b>여기</b>{Enter}');

    await expect.element(chatInput()).not.toBeInTheDocument();
    await expect.element(ownChat()).toHaveTextContent('<b>여기</b>');
    await expect.element(remoteChat()).toHaveTextContent('<b>여기</b>');

    await expect.element(remoteChat()).not.toBeInTheDocument();
    await expect.element(ownChat()).not.toBeInTheDocument();
    await expect.element(pointerIn(B)).toBeInTheDocument();
    expect(changed).not.toHaveBeenCalled();
  });

  it('새 말은 앞 말을 바꾸고, Esc · 빈 글은 보내지 않는다', async () => {
    await openSamePage();
    await openChat();
    await userEvent.keyboard('취소{Escape}');
    await expect.element(chatInput()).not.toBeInTheDocument();
    await openChat();
    await userEvent.keyboard('  {Enter}');
    await expect.element(chatInput()).not.toBeInTheDocument();
    expect(ownChat().elements()).toHaveLength(0);

    await openChat();
    await userEvent.keyboard('첫말{Enter}');
    await expect.element(remoteChat()).toHaveTextContent('첫말');
    await openChat();
    await userEvent.keyboard('둘째{Enter}');
    await expect.element(remoteChat()).toHaveTextContent('둘째');
    expect(remoteChat().elements()).toHaveLength(1);
  });

  it('한글 조합 중 Enter로는 보내지지 않는다', async () => {
    await openSamePage();
    await openChat();
    await cdp().send('Input.imeSetComposition', {
      text: '하',
      selectionStart: 1,
      selectionEnd: 1,
    });
    chatInput()
      .element()
      .dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          keyCode: ENTER_CODE,
          isComposing: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    await cdp().send('Input.insertText', { text: '한' });
    await expect.element(chatInput()).toHaveValue('한');
    expect(ownChat().elements()).toHaveLength(0);

    await userEvent.keyboard('{Enter}');
    await expect.element(remoteChat()).toHaveTextContent('한');
  });

  it('입력칸 안의 `/`는 글자이고, 포인터가 캔버스 밖이면 열리지 않는다', async () => {
    await openSamePage();
    const field = page.getByTestId(A).getByLabelText(FIELD);
    await field.click();
    await userEvent.keyboard('/');
    await expect.element(field).toHaveValue('/');
    expect(chatInput().elements()).toHaveLength(0);

    await paneOf(A).click({ position: BLANK });
    await userEvent.hover(document.documentElement, {
      position: { x: PAIR_VIEWPORT.width - 1, y: 0 },
    });
    await userEvent.keyboard('/');
    expect(chatInput().elements()).toHaveLength(0);
  });

  it('캔버스 오른쪽 아래 끝에서도 말풍선이 잘리지 않는다', async () => {
    await openSamePage();
    const canvas = page.getByTestId(A).element().querySelector('.react-flow')!;
    const box = canvas.getBoundingClientRect();
    await paneOf(A).hover({
      position: { x: box.width - 4, y: box.height - 4 },
    });
    await userEvent.keyboard('/');
    await expect.element(chatInput()).toHaveFocus();
    const input = chatInput().element().getBoundingClientRect();
    expect(input.right).toBeLessThanOrEqual(box.right);
    expect(input.bottom).toBeLessThanOrEqual(box.bottom);
  });
});
