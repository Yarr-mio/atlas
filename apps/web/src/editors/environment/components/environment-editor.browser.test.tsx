import { selectEnvironment, selectMarkdown } from '@polaris/doc-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  renderEnvironment,
  seedEnvironment,
} from '@/editors/environment/testing/environment-fixture';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 800 };
/** 가짜 키. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4'].join('_');
const COMMIT = '9f86d081884c7d659a2feaa0c55ad0159f86d081';
const REFUSED = '값은 저장하지 않습니다';

const envVar = (doc: Y.Doc, name: string) =>
  selectEnvironment(doc).envVars.find((item) => item.name === name);
const environmentNames = (doc: Y.Doc) =>
  selectEnvironment(doc).environments.map(({ name }) => name);

function captureDownloads() {
  const files: Blob[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    if (blob instanceof Blob) {
      files.push(blob);
    }
    return 'blob:env';
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue();
  return files;
}

describe('환경 · 배포 편집기(D15)', () => {
  useViewport(VIEWPORT);
  afterEach(() => vi.restoreAllMocks());

  it('환경을 더하고 칸을 고친 뒤 지우고, ⌘Z로 되돌린다', async () => {
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    await screen.getByRole('button', { name: '환경 추가' }).click();
    const name = screen.getByRole('combobox', { name: '새 환경 이름' });
    await expect.element(name).toHaveFocus();
    await userEvent.keyboard('dev{Enter}');
    await screen
      .getByRole('textbox', { name: 'dev URL' })
      .fill('https://dev.atlas.app');
    await userEvent.keyboard('{Enter}');
    expect(selectEnvironment(doc).environments.at(-1)).toMatchObject({
      name: 'dev',
      url: 'https://dev.atlas.app',
    });

    await screen.getByRole('button', { name: 'dev 지우기' }).click();
    expect(environmentNames(doc)).toEqual(['local', 'staging', 'prod']);
    await userEvent.keyboard(UNDO_KEYS);
    expect(environmentNames(doc)).toEqual(['local', 'staging', 'prod', 'dev']);
  });

  it('담당을 고르면 이름이, 모두 고르면 `전원`이 보인다', async () => {
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    await expect
      .element(screen.getByRole('button', { name: 'local 담당: 전원' }))
      .toBeVisible();
    await screen.getByRole('button', { name: 'prod 담당: 준호' }).click();
    await screen
      .getByRole('dialog', { name: 'prod 담당' })
      .getByRole('checkbox', { name: '민석' })
      .click();
    await expect
      .element(screen.getByRole('button', { name: 'prod 담당: 전원' }))
      .toBeInTheDocument();
  });

  it('변수 이름 규칙 · 겹치는 이름을 거부하고 까닭을 보인다', async () => {
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    await screen.getByRole('button', { name: '변수 추가' }).click();
    const name = screen.getByRole('textbox', { name: '새 변수 이름' });
    await name.fill('port');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(
        '영문 대문자 · 숫자 · _ 만 쓰고 영문 대문자로 시작합니다',
      );
    await name.fill('PORT');
    await userEvent.keyboard('{Enter}');
    expect(envVar(doc, 'PORT')).toMatchObject({ required: true });

    const bucket = screen.getByRole('textbox', { name: 'S3_BUCKET 이름' });
    await bucket.fill('DATABASE_URL');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('같은 레포에 같은 이름의 변수가 있습니다');
    await userEvent.keyboard('{Escape}');
    await expect.element(bucket).toHaveValue('S3_BUCKET');
  });

  it('비밀처럼 보이는 예시는 문서에 넣지 않고 안내한다(AC-CM-07)', async () => {
    const { doc } = seedEnvironment();
    const updates: Uint8Array[] = [];
    doc.on('update', (update: Uint8Array) => updates.push(update));
    const screen = await renderEnvironment(doc);
    const example = screen.getByRole('textbox', { name: 'S3_BUCKET 예시' });
    await example.fill(FAKE_KEY);
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('alert')).toHaveTextContent(REFUSED);
    await expect.element(example).toHaveValue(FAKE_KEY);
    expect(envVar(doc, 'S3_BUCKET')?.example).toBe('atlas-files');
    expect(updates).toEqual([]);
  });

  it('다른 칸은 비밀이 든 글만 거부하고 커밋 해시는 받는다(AC-CM-07)', async () => {
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    const method = screen.getByRole('textbox', { name: 'prod 배포 방식' });
    await method.fill(`키 ${FAKE_KEY} 로 배포`);
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('alert')).toHaveTextContent(REFUSED);
    await method.fill(`커밋 ${COMMIT}`);
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
    expect(selectEnvironment(doc).environments.at(-1)?.deployMethod).toBe(
      `커밋 ${COMMIT}`,
    );
  });

  it('비밀로 바꾸면 예시를 지우고 예시 칸을 닫는다', async () => {
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    await screen.getByRole('switch', { name: 'S3_BUCKET 비밀' }).click();
    expect(envVar(doc, 'S3_BUCKET')).toMatchObject({
      secret: true,
      example: '',
    });
    await expect
      .element(screen.getByRole('textbox', { name: 'S3_BUCKET 예시' }))
      .not.toBeInTheDocument();
  });

  it('레포와 필수를 바꾼다', async () => {
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    await screen.getByRole('button', { name: 'S3_BUCKET 레포: BE' }).click();
    await screen
      .getByRole('menu', { name: 'S3_BUCKET 레포' })
      .getByRole('menuitemradio', { name: 'FE' })
      .click();
    await screen.getByRole('switch', { name: 'S3_BUCKET 필수' }).click();
    expect(envVar(doc, 'S3_BUCKET')).toMatchObject({
      repoAlias: 'FE',
      required: false,
    });
  });

  it('레포를 고르면 그 레포 변수만 `.env.example`로 내보내고 비밀은 빈 값이다', async () => {
    const files = captureDownloads();
    const { doc } = seedEnvironment();
    const screen = await renderEnvironment(doc);
    await screen.getByRole('button', { name: '.env.example 내보내기' }).click();
    await screen.getByRole('menuitem', { name: 'BE' }).click();
    expect(await files[0]?.text()).toBe(
      [
        '# Postgres 연결 문자열\nDATABASE_URL=',
        '# 첨부 버킷 이름\nS3_BUCKET=atlas-files',
        '# App 비공개 키\n# 필수 아님\nGITHUB_APP_KEY=\n',
      ].join('\n\n'),
    );
  });

  it('실행 절차를 적고, 링크로 연 환경을 강조한다', async () => {
    const { doc, prod } = seedEnvironment();
    const screen = await renderEnvironment(doc, prod);
    await screen.getByRole('textbox', { name: '실행 · 배포 절차' }).click();
    await userEvent.keyboard('pnpm dev');
    expect(selectMarkdown(doc)).toBe('pnpm dev');
    expect(
      document
        .querySelector('[aria-current="true"] input')
        ?.getAttribute('aria-label'),
    ).toBe('prod 이름');
  });
});
