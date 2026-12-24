import { describe, expect, it, vi } from 'vitest';
import {
  IssueLog,
  ReadTooLongError,
} from '@/editors/erd/exchange/lib/issue-log';
import {
  DBML,
  file,
  renderSeeded,
} from '@/editors/erd/testing/erd-import-fixture';
import { useViewport } from '@/shared/testing/viewport';

describe('가져올 파일 고르기', () => {
  useViewport({ width: 1280, height: 800 });

  it('먼저 고른 파일이 늦게 읽혀도 나중에 고른 파일의 미리보기를 덮지 않는다', async () => {
    const { screen } = await renderSeeded();
    const slow = file('slow.dbml', DBML);
    let finish: (bytes: ArrayBuffer) => void = () => undefined;
    const reading = new Promise<ArrayBuffer>((resolve) => {
      finish = resolve;
    });
    slow.arrayBuffer = () => reading;
    const input = screen.getByLabelText('DBML · Prisma 파일').element();
    const choose = (picked: File) => {
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: Object.assign([picked], { item: () => picked }),
      });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    choose(slow);
    choose(file('fast.dbml', DBML));
    await expect.element(screen.getByText(/^fast\.dbml/)).toBeVisible();
    finish(new TextEncoder().encode(DBML).buffer);
    await reading;
    // 늦게 온 파일이 덮는다면 그려질 시간
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect.element(screen.getByText(/^fast\.dbml/)).toBeVisible();
    await screen.getByRole('button', { name: '취소' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('UTF-8이 아닌 파일은 인코딩을 바꾸라고 알리고 열지 않는다', async () => {
    const { screen, pick } = await renderSeeded();
    const utf16 = Uint8Array.from(DBML, (char) => char.charCodeAt(0)).reduce<
      number[]
    >((bytes, byte) => [...bytes, byte, 0], []);
    const cp949 = [...new TextEncoder().encode('// '), 0xc8, 0xb8, 0xbf, 0xf8];
    for (const bytes of [[0xff, 0xfe, ...utf16], utf16, cp949]) {
      await pick(new File([new Uint8Array(bytes)], 'atlas.dbml'));
      await expect
        .element(screen.getByText(/인코딩을 UTF-8로 바꿔 저장한 뒤/))
        .toBeVisible();
      await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
      await pick(file('atlas.dbml', DBML));
      await screen
        .getByRole('dialog')
        .getByRole('button', { name: '취소' })
        .click();
      await expect
        .element(screen.getByText(/인코딩을 UTF-8로/))
        .not.toBeInTheDocument();
    }
  });

  it('읽는 데 너무 오래 걸리면 그만두고 알린다', async () => {
    const { screen, pick } = await renderSeeded();
    const clock = vi
      .spyOn(IssueLog.prototype, 'tick')
      .mockImplementation(() => {
        throw new ReadTooLongError();
      });
    try {
      await pick(file('slow.dbml', DBML));
      await expect
        .element(screen.getByText(/너무 오래 걸려 그만두었습니다/))
        .toBeVisible();
      await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    } finally {
      clock.mockRestore();
    }
  });

  it('캔버스가 그릴 수 없을 만큼 많은 파일은 열지 않고 알린다', async () => {
    const { screen, pick } = await renderSeeded();
    const tables = (count: number) =>
      Array.from({ length: count }, (_, i) => `Table t${i} { id int }\n`).join(
        '',
      );
    const columns = Array.from({ length: 10_001 }, (_, i) => `c${i} int\n`);
    const relations = Array.from(
      { length: 1001 },
      (_, i) => `Ref: a.k > a.c${i}\n`,
    );
    const wide = `Table a { k int\n${columns.slice(0, 1001).join('')}}\n`;
    for (const [text, over] of [
      [tables(1001), '테이블 1,001개(최대 1,000개).'],
      [`Table a {\n${columns.join('')}}`, '컬럼 10,001개(최대 10,000개).'],
      [`${wide}${relations.join('')}`, '관계선 1,001개(최대 1,000개).'],
      [
        `${tables(1001)}Table a {\n${columns.join('')}}`,
        '테이블 1,002개(최대 1,000개) · 컬럼 11,002개(최대 10,000개).',
      ],
    ] as const) {
      await pick(file('big.dbml', text));
      await expect
        .element(screen.getByRole('alert'))
        .toHaveTextContent(
          `한 번에 가져올 수 있는 수를 넘었습니다: ${over} 필요한 테이블만 남긴 파일을 골라 주세요.`,
        );
      await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
      await pick(file('atlas.dbml', DBML));
      await screen
        .getByRole('dialog')
        .getByRole('button', { name: '취소' })
        .click();
    }
    await pick(file('fits.dbml', tables(1000)));
    await expect.element(screen.getByText('추가 2,000')).toBeVisible();
  });
});
