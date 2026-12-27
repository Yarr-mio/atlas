import {
  selectArchitecture,
  selectCanvasNodes,
  selectMarkdown,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  ArchitecturePage,
  newArchitectureDoc,
  renderArchitecture,
  seedArchitecture,
} from '@/editors/architecture/testing/architecture-fixture';
import { CANVAS_ZOOM_VARIABLE } from '@/editors/canvas/lib/canvas-config';
import { loadWebFont } from '@/shared/fonts';
import { catchDownloadNames } from '@/shared/testing/catch-downloads';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';
import { shortenExportLimit, stickFonts } from '@/shared/testing/stuck-fonts';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const DRAG_STEPS = 10;
/** 가짜 키. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const JUA_FILES = '*jua*.woff*';
/** 구성도를 화면에 맞추기 전 배율 */
const UNFITTED_ZOOM = '1';

const nodeOf = (doc: Y.Doc, id: string) =>
  selectArchitecture(doc).nodes.find((node) => node.id === id);
const arrowsOf = (doc: Y.Doc) =>
  selectArchitecture(doc).arrows.map(({ from, to, label }) => [
    from,
    to,
    label,
  ]);

describe('아키텍처 개요 편집기(D14)', () => {
  useViewport({ width: 1280, height: 800 });

  it('종류별 단추로 노드를 만들면 이름을 바로 고치고, ⌘Z로 되돌린다', async () => {
    const doc = newArchitectureDoc();
    const screen = await renderArchitecture(doc);
    await expect
      .element(screen.getByText(/아직 노드가 없습니다/))
      .toBeVisible();
    await screen.getByRole('button', { name: '서비스 추가' }).click();
    await expect
      .element(screen.getByRole('textbox', { name: '노드 이름' }))
      .toHaveFocus();
    await userEvent.keyboard('api-server{Enter}');
    await screen.getByRole('button', { name: '큐 추가' }).click();
    await expect
      .element(screen.getByRole('textbox', { name: '노드 이름' }))
      .toHaveFocus();
    await userEvent.keyboard('jobs{Enter}');
    expect(
      selectArchitecture(doc).nodes.map(({ kind, name }) => [kind, name]),
    ).toEqual([
      ['service', 'api-server'],
      ['queue', 'jobs'],
    ]);
    const bottomOf = (name: string) =>
      screen.getByRole('group', { name }).element().getBoundingClientRect()
        .bottom;
    const toolbar = screen
      .getByRole('toolbar', { name: '캔버스 도구' })
      .element()
      .getBoundingClientRect();
    const [first, second] = selectCanvasNodes(doc);
    expect([first!.x, first!.y]).not.toEqual([second!.x, second!.y]);
    expect(bottomOf('api-server 서비스')).toBeLessThan(toolbar.top);
    expect(bottomOf('jobs 큐')).toBeLessThan(toolbar.top);
    await expect.element(screen.getByText('노드 2 · 화살표 0')).toBeVisible();

    await screen
      .getByRole('complementary')
      .getByRole('button', { name: '노드 삭제' })
      .click();
    expect(selectArchitecture(doc).nodes).toHaveLength(1);
    await screen.getByRole('group', { name: 'api-server 서비스' }).click();
    await userEvent.keyboard(UNDO_KEYS);
    expect(selectArchitecture(doc).nodes).toHaveLength(2);
  });

  it('`화살표 잇기`로 두 노드를 고르면 화살표가 생기고 라벨을 적는다. 이미 이은 노드는 알린다', async () => {
    const { doc, web, github } = seedArchitecture();
    const screen = await renderArchitecture(doc);
    await screen.getByRole('button', { name: '화살표 잇기' }).click();
    await screen
      .getByRole('button', { name: 'web (React SPA) 시작으로 고르기' })
      .click();
    await screen
      .getByRole('button', { name: 'api-server (NestJS) 대상으로 고르기' })
      .click();
    await expect.element(screen.getByText(/이미 이은 노드/)).toBeVisible();
    await screen
      .getByRole('button', { name: 'GitHub 대상으로 고르기' })
      .click();
    const label = screen.getByRole('textbox', { name: '라벨' });
    await label.fill('OAuth');
    await userEvent.keyboard('{Enter}');
    expect(arrowsOf(doc)).toContainEqual([web, github, 'OAuth']);

    await screen.getByRole('button', { name: '방향 바꾸기' }).click();
    expect(arrowsOf(doc)).toContainEqual([github, web, 'OAuth']);
    await screen.getByRole('button', { name: '화살표 삭제' }).click();
    expect(arrowsOf(doc)).toHaveLength(4);
  });

  it('연결점에서 노드로 끌어 잇는다', async () => {
    const { doc, db, s3 } = seedArchitecture();
    const screen = await renderArchitecture(doc);
    await screen
      .getByRole('group', { name: 'PostgreSQL 데이터베이스' })
      .hover();
    await userEvent.dragAndDrop(
      screen.getByLabelText('PostgreSQL 오른쪽 연결점'),
      screen.getByRole('group', { name: 'S3 외부 시스템' }),
      { steps: DRAG_STEPS },
    );
    await vi.waitFor(() => expect(arrowsOf(doc)).toContainEqual([db, s3, '']));
  });

  it('패널에서 종류 · 레포 · 설명을 고친다', async () => {
    const { doc, db } = seedArchitecture();
    const screen = await renderArchitecture(doc);
    await screen.getByText('PostgreSQL').click();
    const panel = screen.getByRole('complementary', { name: '노드 속성' });
    await panel.getByRole('combobox', { name: /종류/ }).click();
    await screen.getByRole('option', { name: '큐' }).click();
    await panel.getByRole('combobox', { name: /레포/ }).click();
    await screen.getByRole('option', { name: 'BE' }).click();
    const description = panel.getByRole('textbox', { name: '설명' });
    await description.fill('주 저장소\n백업은 매일');
    await panel.getByRole('heading', { name: '노드 속성' }).click();
    expect(nodeOf(doc, db)).toMatchObject({
      kind: 'queue',
      repoAlias: 'BE',
      description: '주 저장소\n백업은 매일',
    });
  });

  it('노드 · 화살표 칸의 비밀을 알리고, `보기`가 그 항목을 골라 칸으로 간다(AC-CM-07)', async () => {
    const { doc, db } = seedArchitecture();
    const screen = await renderArchitecture(doc);
    await screen.getByText('PostgreSQL').click();
    const panel = screen.getByRole('complementary', { name: '노드 속성' });
    const description = panel.getByRole('textbox', { name: '설명' });
    await description.fill(`키 ${FAKE_KEY}`);
    await panel.getByRole('heading', { name: '노드 속성' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toMatchTextContent(/비밀 값으로 보이는 글이 1곳 있습니다/);
    expect(nodeOf(doc, db)?.description).toBe(`키 ${FAKE_KEY}`);

    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    await screen.getByRole('button', { name: '보기', exact: true }).click();
    await expect.element(description).toHaveFocus();
    expect(getSelection()?.toString()).toBe(FAKE_KEY);
  });

  it('레포 칩을 누르면 그 레포로 거르기를 알리고, 노드 패널은 열지 않는다', async () => {
    const { doc } = seedArchitecture();
    const onRepoToggle = vi.fn<(alias: string) => void>();
    const screen = await renderArchitecture(doc, { onRepoToggle });
    const chip = screen.getByRole('button', { name: 'FE 레포로 문서 거르기' });
    await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
    await chip.click();
    expect(onRepoToggle).toHaveBeenCalledExactlyOnceWith('FE');
    await expect
      .element(screen.getByRole('complementary'))
      .not.toBeInTheDocument();
  });

  it('`[[아키텍처 개요#이름]]`으로 열면 그 노드를 고르고, 다른 이름이면 옮겨 고른다', async () => {
    const { doc, api, s3 } = seedArchitecture();
    const screen = await renderArchitecture(doc, { focusItemId: api });
    const name = screen.getByRole('textbox', { name: '이름' });
    await expect.element(name).toHaveValue('api-server (NestJS)');
    await screen.rerender(<ArchitecturePage doc={doc} focusItemId={s3} />);
    await expect.element(name).toHaveValue('S3');
  });

  it('설명 글을 고친다', async () => {
    const doc = newArchitectureDoc();
    const screen = await renderArchitecture(doc);
    await screen
      .getByRole('region', { name: '설명' })
      .getByRole('textbox')
      .click();
    await userEvent.keyboard('FE는 api-server만 부른다');
    expect(selectMarkdown(doc)).toBe('FE는 api-server만 부른다');
  });

  it('구성도를 PNG로 내보낸다', async () => {
    const { doc } = seedArchitecture();
    const screen = await renderArchitecture(doc);
    const blobs: Blob[] = [];
    const url = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return 'blob:test';
    });
    const names: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        names.push(this.download);
      });
    try {
      await screen.getByRole('button', { name: 'PNG 내보내기' }).click();
      await vi.waitFor(() => expect(names).toEqual(['아키텍처 개요.png']), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      const image = await createImageBitmap(blobs.at(-1)!);
      expect(image.width).toBeGreaterThan(image.height);
    } finally {
      url.mockRestore();
      click.mockRestore();
    }
  });

  it('글꼴 요청이 응답하지 않으면 캔버스 · 단추를 되돌리고 알린 뒤, 다시 누르면 내보낸다', async () => {
    await loadWebFont('jua');
    const fonts = await stickFonts(JUA_FILES);
    const restoreLimit = shortenExportLimit();
    const names = catchDownloadNames();
    try {
      const screen = await renderArchitecture(seedArchitecture().doc);
      const button = screen.getByRole('button', { name: 'PNG 내보내기' });
      const exportPng = async () => {
        await expect.element(button).toBeEnabled();
        await button.click();
      };
      const canvas = document.querySelector<HTMLElement>('.react-flow')!;
      await expect
        .poll(() => canvas.style.getPropertyValue(CANVAS_ZOOM_VARIABLE))
        .not.toBe(UNFITTED_ZOOM);
      const style = canvas.style.cssText;
      await exportPng();
      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent('PNG로 내보내지 못했습니다. 다시 시도해 주세요.');
      expect(canvas.style.cssText).toBe(style);
      expect(names).toEqual([]);

      fonts.recover();
      restoreLimit();
      await exportPng();
      await vi.waitFor(() => expect(names).toEqual(['아키텍처 개요.png']), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      expect(canvas.style.cssText).toBe(style);
      expect(screen.getByRole('alert').query()).toBeNull();
    } finally {
      restoreLimit();
      await fonts.stop();
      vi.restoreAllMocks();
    }
  });
});
