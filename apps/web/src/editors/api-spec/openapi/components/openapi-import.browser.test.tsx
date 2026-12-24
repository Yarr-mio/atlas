import {
  addApiEndpoint,
  addApiResponse,
  addApiSchema,
  ensureSchemaVersion,
  selectApiSpec,
  writeOpenApi,
} from '@polaris/doc-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { OPENAPI_MAX_BYTES } from '@/editors/api-spec/openapi/lib/openapi-file';
import { ApiSpecPage } from '@/editors/api-spec/testing/api-spec-page';
import { sampleSpec } from '@/editors/api-spec/testing/sample-spec';
import { idOf } from '@/shared/testing/created-id';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const VIEWPORT = { width: 1000, height: 900 };
const EXISTING = 10;
const KEPT = 8;
/** 미리보기가 줄여 보이는 수(200)보다 많게 */
const MANY_DELETES = 250;
const MANY_ADDS = 300;

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

const fileOf = (text: string, name = 'openapi.yaml') => new File([text], name);

async function open(doc: Y.Doc) {
  const screen = await render(<ApiSpecPage doc={doc} />);
  const upload = (file: File) =>
    userEvent.upload(screen.getByLabelText('OpenAPI 파일'), file);
  const dialog = screen.getByRole('dialog', { name: 'OpenAPI 가져오기' });
  return { screen, upload, dialog };
}

describe('OpenAPI 가져오기(CM-9)', () => {
  useViewport(VIEWPORT);
  afterEach(() => vi.restoreAllMocks());

  it('기존 10개 중 8개가 있는 YAML: 추가 · 변경 · 삭제를 보이고, 반영하면 8개의 id가 남고, ⌘Z 한 번에 돌아온다(AC-CM-08)', async () => {
    const doc = newDoc();
    const ids = Array.from({ length: EXISTING }, (_, n) =>
      idOf(addApiEndpoint(doc, { method: 'get', path: `/items/${n}` })),
    );
    const kept = ids.slice(0, KEPT);
    const { upload, dialog } = await open(doc);
    await upload(
      fileOf(
        [
          'openapi: 3.1.0',
          'paths:',
          ...kept.map(
            (_, n) => `  /items/${n}: { get: { summary: 요약 ${n} } }`,
          ),
          '  /new: { post: { responses: { default: { description: 실패 } } } }',
        ].join('\n'),
      ),
    );
    await expect.element(dialog.getByText('추가 1')).toBeVisible();
    await expect.element(dialog.getByText('변경 8')).toBeVisible();
    await expect.element(dialog.getByText('삭제 2')).toBeVisible();
    await expect
      .element(dialog.getByRole('region', { name: '그대로 담지 못하는 것' }))
      .toMatchTextContent(/POST \/new · default/);

    const before = selectApiSpec(doc);
    await dialog.getByRole('button', { name: '반영' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    const { endpoints } = selectApiSpec(doc);
    expect(endpoints.slice(0, KEPT).map(({ id }) => id)).toEqual(kept);
    expect(endpoints[0]?.summary).toBe('요약 0');
    expect(endpoints).toHaveLength(KEPT + 1);

    await userEvent.keyboard(UNDO_KEYS);
    expect(selectApiSpec(doc)).toEqual(before);
  });

  it('바뀌는 것이 많아도 지울 항목은 맨 앞에 모두 보인다', async () => {
    const doc = newDoc();
    for (let n = 0; n < MANY_DELETES; n += 1) {
      addApiEndpoint(doc, { method: 'delete', path: `/old/${n}` });
    }
    const kept = idOf(addApiEndpoint(doc, { method: 'get', path: '/new/0' }));
    addApiResponse(doc, { parent: kept, status: 404 });
    const { upload, dialog } = await open(doc);
    const paths = Object.fromEntries(
      Array.from({ length: MANY_ADDS }, (_, n) => [
        `/new/${n}`,
        { get: { responses: {} } },
      ]),
    );
    await upload(fileOf(JSON.stringify({ openapi: '3.1.0', paths })));
    await expect
      .element(dialog)
      .toMatchTextContent(/파일에 없는 항목은 지웁니다/);
    const deletes = dialog.getByRole('region', { name: '지울 항목' });
    expect(deletes.getByRole('listitem').elements()).toHaveLength(
      MANY_DELETES + 1,
    );
    await expect
      .element(deletes)
      .toMatchTextContent(/DELETE \/old\/249엔드포인트GET \/new\/0 › 404응답$/);
    await expect
      .element(dialog.getByText(`삭제 ${MANY_DELETES + 1}`))
      .toBeVisible();
    await expect.element(deletes.getByText('DELETE /old/0')).toBeInViewport();
  });

  it('쓰는 곳이 남는 스키마를 지우게 되면 몇 곳인지 알린다', async () => {
    const doc = newDoc();
    const used = idOf(addApiSchema(doc, { name: 'Used' }));
    addApiEndpoint(doc, { method: 'get', path: '/a', requestSchema: used });
    const { upload, dialog } = await open(doc);
    const components = { schemas: { Other: { type: 'object' } } };
    await upload(fileOf(JSON.stringify({ openapi: '3.1.0', components })));
    await expect
      .element(dialog.getByRole('region', { name: '지울 항목' }))
      .toMatchTextContent(/Used공용 스키마쓰는 곳 1곳의 연결이 끊김$/);
  });

  it('내보낸 JSON · YAML을 다시 가져오면 바뀌는 것이 없다', async () => {
    const { doc } = sampleSpec();
    const files: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      files.push(blob as Blob);
      return 'blob:openapi';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue();
    const { screen, upload, dialog } = await open(doc);
    for (const format of ['JSON', 'YAML']) {
      await screen.getByRole('button', { name: '내보내기' }).click();
      await screen
        .getByRole('menuitem', { name: `OpenAPI 3.1 ${format}` })
        .click();
    }
    await expect
      .poll(() => files.length, { timeout: FILE_EXPORT_WAIT_MS })
      .toBe(2);
    const [json, yaml] = await Promise.all(files.map((file) => file.text()));
    expect(JSON.parse(json!)).toEqual(
      JSON.parse(JSON.stringify(writeOpenApi(selectApiSpec(doc), 'API 명세'))),
    );
    for (const [name, text] of [
      ['a.json', json!],
      ['a.yaml', yaml!],
    ] as const) {
      await upload(fileOf(text, name));
      await expect
        .element(dialog)
        .toMatchTextContent(/지금 명세와 같아 바뀌는 것이 없습니다\./);
      await expect
        .element(dialog.getByRole('button', { name: '반영' }))
        .toBeDisabled();
      await dialog.getByRole('button', { name: '취소' }).click();
    }
  });

  const manyAliases = `a: &a 1\nb: [${Array(200).fill('*a').join(', ')}]`;
  it.each([
    ['3.0', 'openapi: 3.0.3', /OpenAPI 3\.1 파일만/],
    ['OpenAPI가 아님', 'name: 설정', /OpenAPI 파일이 아닙니다/],
    ['깨진 글', 'a: [', /읽을 수 없는 파일입니다/],
    ['맵을 키로 쓴 것', '? '.repeat(400), /읽을 수 없는 파일입니다/],
    [
      '같은 경로가 두 번',
      'openapi: 3.1.0\npaths:\n  /a: {}\n  /a: {}',
      /같은 이름이 한자리에 두 번 있습니다: \/a/,
    ],
    [
      'NUL 글자',
      '{"openapi":"3.1.0","paths":{"/a":{"get":{"summary":"앞\\u0000뒤"}}}}',
      /저장할 수 없는 글자\(NUL\)가 있습니다: 앞␀뒤/,
    ],
    ['지나친 별칭', manyAliases, /파일이 너무 큽니다/],
    ['너무 큰 파일', 'x'.repeat(OPENAPI_MAX_BYTES + 1), /파일이 너무 큽니다/],
    [
      '밖을 가리키는 $ref',
      'openapi: 3.1.0\npaths: { /a: { $ref: "https://evil.test/a.yaml" } }',
      /파일 밖을 가리키는 \$ref가 있어 .*evil\.test\/a\.yaml/,
    ],
  ])(
    '%s: 까닭을 알리고 문서도 네트워크도 건드리지 않는다',
    async (_name, text, message) => {
      const { doc } = sampleSpec();
      const before = selectApiSpec(doc);
      const { screen, upload, dialog } = await open(doc);
      const request = vi.spyOn(window, 'fetch');
      await upload(fileOf(text));
      await expect
        .element(screen.getByRole('alert'))
        .toMatchTextContent(message);
      await expect.element(dialog).not.toBeInTheDocument();
      expect(request).not.toHaveBeenCalled();
      expect(selectApiSpec(doc)).toEqual(before);
    },
  );
});
