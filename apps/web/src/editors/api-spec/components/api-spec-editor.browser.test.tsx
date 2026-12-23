import {
  addApiEndpoint,
  addApiSchema,
  ensureSchemaVersion,
  selectApiSpec,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { ApiSpecPage } from '@/editors/api-spec/testing/api-spec-page';
import { sampleSpec } from '@/editors/api-spec/testing/sample-spec';
import { idOf } from '@/shared/testing/created-id';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1000, height: 800 };

function endpointOf(doc: Y.Doc, name: string) {
  const found = selectApiSpec(doc).endpoints.find((each) => each.name === name);
  if (!found) {
    throw new Error(`${name} 없음`);
  }
  return found;
}

describe('API 명세 편집기: 세 탭(D12 · D12-2 · D12-3)', () => {
  useViewport(VIEWPORT);

  it('태그별 목록과 상세를 보이고, 스키마 · 사용처 · 에러 코드 링크로 탭을 오간다', async () => {
    const { doc, save } = sampleSpec();
    const screen = await render(<ApiSpecPage doc={doc} focusItemId={save} />);
    const list = screen.getByRole('navigation', { name: '엔드포인트 목록' });
    await expect.element(list.getByText('엔드포인트 8')).toBeVisible();
    await expect
      .element(list.getByRole('region', { name: 'saves' }))
      .toHaveTextContent('savesGET/savesPOST/savesDELETE/saves/{id}');
    await expect
      .element(list.getByText('/auth/logout'))
      .toHaveClass('line-through');

    const detail = screen.getByRole('article', { name: 'POST /saves' });
    await expect
      .element(detail.getByRole('table', { name: 'SavedPostingCreate 필드' }))
      .toMatchTextContent(/postingIdstring예저장할 공고 ID/);
    await detail
      .getByRole('list', { name: '응답' })
      .getByRole('button', { name: 'SavedPosting', exact: true })
      .click();

    await expect
      .element(screen.getByRole('tab', { name: '공용 스키마' }))
      .toHaveAttribute('aria-selected', 'true');
    const usages = screen.getByRole('list', { name: '사용처' });
    await expect
      .element(usages)
      .toMatchTextContent(/GET\/saves200 응답 \(배열\)/);
    await expect.element(usages).toMatchTextContent(/POST\/saves201 응답/);

    await screen.getByRole('tab', { name: '에러 코드' }).click();
    await expect
      .element(
        screen.getByRole('heading', {
          name: '에러 코드 3 · 응답 본문은 공용 스키마 ErrorBody',
        }),
      )
      .toBeVisible();
    await screen
      .getByRole('button', { name: 'SAVE_LIMIT_EXCEEDED 사용처 1곳' })
      .click();
    await screen.getByRole('button', { name: '/saves' }).click();
    await expect.element(detail).toBeVisible();
  });

  it('필드 · 매개변수 · 응답을 더하고 고친다. 어긋난 이름은 까닭을 보이고 쓰지 않는다', async () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    addApiEndpoint(doc, { method: 'post', path: '/saves' });
    const posting = idOf(addApiSchema(doc, { name: 'Posting' }));
    const screen = await render(<ApiSpecPage doc={doc} />);

    await screen.getByRole('button', { name: '필드 추가' }).click();
    await userEvent.keyboard('posting id{Enter}');
    await expect
      .element(screen.getByRole('alert'))
      .toMatchTextContent(/빈칸 · # \| \[ \] 없이 적습니다\./);
    expect(endpointOf(doc, 'POST /saves').requestFields[0]?.name).toBe('field');
    const name = screen.getByRole('textbox', { name: '필드 이름' });
    await name.fill('posting');
    await userEvent.keyboard('{Enter}');
    await screen.getByRole('button', { name: 'posting 타입: string' }).click();
    await userEvent.keyboard('Posti{Enter}');
    await screen.getByRole('checkbox', { name: 'posting 필수' }).click();
    await screen
      .getByRole('textbox', { name: 'posting 설명' })
      .fill('저장할 공고');
    expect(endpointOf(doc, 'POST /saves').requestFields).toMatchObject([
      {
        name: 'posting',
        ref: posting,
        required: false,
        description: '저장할 공고',
      },
    ]);

    await screen.getByRole('button', { name: '매개변수 추가' }).click();
    await userEvent.keyboard('dryRun{Enter}');
    await screen.getByRole('button', { name: '응답 추가' }).click();
    await userEvent.keyboard('201{Enter}');
    await screen.getByRole('button', { name: '201 응답 본문 고르기' }).click();
    await screen.getByRole('checkbox', { name: '배열' }).click();
    await userEvent.keyboard('{Escape}');
    await screen.getByRole('button', { name: '201 응답 본문 고르기' }).click();
    await screen
      .getByRole('dialog', { name: '201 응답 본문' })
      .getByRole('button', { name: 'Posting' })
      .click();
    await expect
      .element(screen.getByRole('button', { name: 'Posting[]' }))
      .toBeVisible();
    expect(endpointOf(doc, 'POST /saves')).toMatchObject({
      params: [{ name: 'dryRun', in: 'query' }],
      responses: [{ status: 201, schema: posting, list: true }],
    });
  });

  it('쓰는 곳이 있는 공용 스키마는 알린 뒤에 지우고, ⌘Z로 참조까지 돌아온다', async () => {
    const { doc, posting } = sampleSpec();
    const screen = await render(
      <ApiSpecPage doc={doc} focusItemId={posting} />,
    );
    await screen.getByRole('button', { name: 'SavedPosting 메뉴' }).click();
    await screen.getByRole('menuitem', { name: '지우기' }).click();
    const dialog = screen.getByRole('dialog', { name: '공용 스키마 지우기' });
    await expect
      .element(dialog)
      .toMatchTextContent(/SavedPosting: 2곳에서 쓰고 있습니다\./);
    await expect.element(dialog).toMatchTextContent(/GET \/saves/);
    await dialog.getByRole('button', { name: '지우기' }).click();
    expect(endpointOf(doc, 'POST /saves').responses[0]?.schema).toBeNull();
    await expect.element(dialog).not.toBeInTheDocument();

    await userEvent.keyboard(UNDO_KEYS);
    expect(endpointOf(doc, 'POST /saves').responses[0]?.schema).toBe(posting);
  });
});

describe('같은 엔드포인트(AC-CM-03)', () => {
  useViewport(VIEWPORT);

  it('이미 있는 METHOD path는 만들지 않고 기존 항목으로 이동을 권한다', async () => {
    const { doc, list, save } = sampleSpec();
    const screen = await render(<ApiSpecPage doc={doc} focusItemId={list} />);
    await screen.getByRole('button', { name: '새 엔드포인트' }).click();
    const dialog = screen.getByRole('dialog', { name: '새 엔드포인트' });
    await dialog.getByRole('combobox', { name: '메서드' }).click();
    await screen.getByRole('option', { name: 'POST' }).click();
    await dialog.getByRole('textbox', { name: '경로' }).fill('/saves');
    await dialog.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(dialog)
      .toMatchTextContent(/같은 이름이 이미 있습니다\./);
    expect(selectApiSpec(doc).endpoints).toHaveLength(8);

    await dialog.getByRole('button', { name: '기존 항목으로 이동' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('article', { name: 'POST /saves' }))
      .toBeVisible();

    // 경로를 고쳐 겹치는 것도 막는다
    await screen.getByRole('button', { name: '메서드: POST' }).click();
    await screen.getByRole('menuitemradio', { name: 'GET' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toMatchTextContent(/같은 이름이 이미 있습니다\./);
    expect(endpointOf(doc, 'POST /saves').id).toBe(save);
  });

  it('두 사람이 동시에 만들어 겹친 것은 둘 다 남기고 알린다', async () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
    addApiEndpoint(doc, { method: 'get', path: '/saves' });
    addApiEndpoint(peer, { method: 'get', path: '/saves' });
    const screen = await render(<ApiSpecPage doc={doc} />);
    await expect
      .element(screen.getByRole('article', { name: 'GET /saves' }))
      .toBeVisible();
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();

    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer));
    await expect
      .element(screen.getByRole('alert'))
      .toMatchTextContent(/같은 이름의 항목이 또 있습니다\./);
    expect(
      screen.getByRole('img', { name: '이름 겹침' }).elements(),
    ).toHaveLength(2);
  });
});
