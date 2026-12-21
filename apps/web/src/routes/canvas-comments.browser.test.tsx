import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import {
  type FakeComments,
  fakeComments,
  replyComments,
} from '@/shared/testing/fake-comments';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 받은 문서마다 IA · 흐름 · 정책 표 · 화면(프레임 + 버튼)을 넣고, 댓글을 달 요소 id를 남긴다 */
const seeded = vi.hoisted(() => {
  const ids: Record<string, string[]> = {};
  return { ids };
});

vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  /** 문서 하나에 다섯 캔버스 문서의 첫 내용과 댓글을 달 요소를 넣는다 */
  function seedCanvases(doc: import('yjs').Doc): Record<string, string> {
    model.ensureSchemaVersion(doc);
    model.seedIa(doc, '알림톡');
    model.seedFlow(doc);
    const flowId = model.selectFlows(doc)[0]?.id ?? '';
    const table = model.addPolicyTable(doc, {
      title: '회원',
      at: { x: 0, y: 0 },
    });
    const frame = model.addScreenNode(doc, {
      type: 'frame',
      parent: null,
      rect: { x: 0, y: 0, width: 390, height: 600 },
      name: '공고 목록',
    });
    const button = model.addScreenNode(doc, {
      type: 'rectangle',
      parent: frame,
      rect: { x: 40, y: 200, width: 300, height: 120 },
      name: '저장 버튼',
    });
    const root = model.selectIaNodes(doc)[0]?.id ?? '';
    const home = model.addIaNode(doc, { parent: root, title: '홈' });
    return {
      ia: home ?? '',
      flow: model.selectFlowCanvas(doc, flowId).steps[0]?.id ?? '',
      policy: table.tableId,
      screens: button ?? '',
    };
  }

  class FakeProvider {
    readonly awareness = null;

    constructor(options: {
      document: import('yjs').Doc;
      onSynced: (data: { state: boolean }) => void;
      onStatus: (data: { status: string }) => void;
    }) {
      queueMicrotask(() => {
        const ids = seedCanvases(options.document);
        for (const [kind, id] of Object.entries(ids)) {
          seeded.ids[kind] = [...(seeded.ids[kind] ?? []), id];
        }
        options.onStatus({ status: original.WebSocketStatus.Connected });
        options.onSynced({ state: true });
      });
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const PROJECT = '/w/polaris/p/ATLAS/planning';
const DESKTOP = { width: 1440, height: 900 };
const AUTHOR = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: '민석',
  email: 'minseok@example.com',
};
const PANEL = '댓글';
const PIN = 'canvas-comment-pin';
const TOOL = 'canvas-comment-tool';
/** 캔버스 왼쪽 위 빈 자리(노드 · 막대에 가리지 않는 곳, 캔버스 기준 px) */
const EMPTY_SPOT = { x: 40, y: 120 };

/** label: 핀 대상 이름(창 제목 · 저장 칸, W10 결정 3+). 흐름은 첫 단계의 기본 이름 */
const KINDS = [
  { kind: 'ia', path: `${PROJECT}/ia`, label: '홈' },
  { kind: 'policy', path: `${PROJECT}/policy`, label: '회원' },
  { kind: 'flow', path: `${PROJECT}/flow`, label: null },
  {
    kind: 'screens',
    path: `${PROJECT}/screens?view=canvas`,
    label: '저장 버튼',
  },
] as const;

let store: FakeComments;

beforeEach(() => {
  seeded.ids = {};
  store = fakeComments(AUTHOR, [AUTHOR]);
  const projects = readProjects(fakeProjects());
  stubShellApi(
    OWNER_SHELL,
    (call) => replyComments(store, call) ?? projects(call),
  );
});

function nodeElement(id: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(
    `.react-flow__node[data-id="${id}"]`,
  );
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node;
}

/** 댓글 도구를 켜고 그 노드 가운데를 누른다 */
async function pickWithTool(screen: Locator, id: string) {
  await screen
    .getByRole('button', { name: '댓글', exact: true })
    .first()
    .click();
  const overlay = screen.getByTestId(TOOL);
  await expect.element(overlay).toBeVisible();
  const node = nodeElement(id).getBoundingClientRect();
  const rect = overlay.element().getBoundingClientRect();
  await userEvent.click(overlay, {
    position: {
      x: node.left + node.width / 2 - rect.left,
      y: node.top + node.height / 2 - rect.top,
    },
  });
}

/** 요소에 댓글 핀을 단다: 도구 → 요소 → "댓글 추가" 입력 → Enter */
async function addPin(screen: Locator, id: string, text: string) {
  await pickWithTool(screen, id);
  const panel = screen.getByRole('dialog', { name: PANEL });
  await panel.getByRole('textbox', { name: '댓글 입력' }).fill(text);
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => store.threads.length).toBe(1);
  const label = store.threads[0]?.targetLabel ?? '';
  expect(label).not.toBe('');
  await expect
    .element(panel.getByRole('heading', { name: `${label} ${PANEL} · 1` }))
    .toBeVisible();
  await expect.element(panel.getByText(text)).toBeVisible();
  return panel;
}

async function openKind(path: string, kind: string) {
  const { screen } = await renderAt(path);
  /** 문서 연결이 여럿 생길 수 있어, 그려진 노드의 id를 고른다 */
  const shown = () =>
    (seeded.ids[kind] ?? []).find(
      (each) =>
        document.querySelector(`.react-flow__node[data-id="${each}"]`) !== null,
    ) ?? '';
  await expect.poll(shown).not.toBe('');
  const id = shown();
  return { screen: screen.locator, id };
}

describe('캔버스 댓글 핀 (CM-1b · AC-PE-23 핀)', () => {
  useViewport(DESKTOP);

  it.each(KINDS)(
    '$kind: 댓글 도구로 요소를 눌러 핀을 달고, 핀을 누르면 창이 열린다',
    async ({ kind, path, label }) => {
      const { screen, id } = await openKind(path, kind);
      const panel = await addPin(screen, id, `${kind} 확인`);
      expect(store.threads[0]?.target).toMatchObject({
        type: 'pin',
        itemKey: id,
      });
      if (label) {
        expect(store.threads[0]?.targetLabel).toBe(label);
      }
      await panel.getByRole('button', { name: '닫기' }).click();
      await expect.element(panel).not.toBeInTheDocument();

      const pin = screen.getByTestId(PIN);
      await expect.element(pin).toBeVisible();
      await pin.click();
      await expect
        .element(
          screen.getByRole('dialog', { name: PANEL }).getByText(`${kind} 확인`),
        )
        .toBeVisible();
    },
  );
});

describe('단축키 C는 댓글 도구만 켠다 (리뷰: FL-5 바로 타자와 겹침)', () => {
  useViewport(DESKTOP);

  it.each(KINDS)(
    '$kind: 빈 캔버스 위에서 C → 댓글 도구 덮개만, 글 상자는 없다. Esc로 끈다',
    async ({ kind, path }) => {
      const { screen } = await openKind(path, kind);
      const pane = document.querySelector<HTMLElement>('.react-flow__pane');
      if (!pane) {
        throw new Error('캔버스가 없다');
      }
      await userEvent.hover(pane, { position: EMPTY_SPOT });
      const textareas = document.querySelectorAll('textarea').length;
      await userEvent.keyboard('c');

      await expect.element(screen.getByTestId(TOOL)).toBeVisible();
      expect(document.querySelectorAll('textarea').length).toBe(textareas);
      expect(document.activeElement?.tagName).not.toBe('TEXTAREA');
      await userEvent.keyboard('{Escape}');
      await expect.element(screen.getByTestId(TOOL)).not.toBeInTheDocument();
    },
  );
});

describe('미리보기 댓글 핀 (PV-4)', () => {
  useViewport(DESKTOP);

  it('캔버스에서 단 핀이 미리보기에도 보이고 누르면 창, `댓글`로 새 자리를 단다', async () => {
    const { screen, id } = await openKind(
      `${PROJECT}/screens?view=canvas`,
      'screens',
    );
    const panel = await addPin(screen, id, '버튼 문구');
    await panel.getByRole('button', { name: '닫기' }).click();

    await screen.getByRole('button', { name: /미리보기/ }).click();
    const preview = screen.getByRole('dialog', { name: '화면 흐름 미리보기' });
    const pin = preview.getByTestId(PIN);
    await expect.element(pin).toBeVisible();
    await pin.click();
    await expect
      .element(
        preview.getByRole('dialog', { name: PANEL }).getByText('버튼 문구'),
      )
      .toBeVisible();
    await preview
      .getByRole('dialog', { name: PANEL })
      .getByRole('button', { name: '닫기' })
      .click();

    await preview.getByRole('button', { name: '댓글', exact: true }).click();
    const overlay = preview.getByTestId(TOOL);
    await expect.element(overlay).toBeVisible();
    await overlay.click();
    await expect
      .element(preview.getByRole('dialog', { name: PANEL }))
      .toBeVisible();
    await expect.element(overlay).not.toBeInTheDocument();
  });
});
