import {
  addApiEndpoint,
  addApiField,
  addApiResponse,
  addApiSchema,
  addErdColumn,
  addErdTable,
} from '@polaris/doc-model';
import { fixedDraft } from './dev-link-fixture.ts';
import { idOf } from './fixed-doc-fixture.ts';
import type { QaCaseFixture } from './qa-case-fixture.ts';

const ORIGIN = { x: 0, y: 0 };

/** `POST /saves` → 응답 201 SavedPosting { id } */
export async function savesApi(f: QaCaseFixture, key: string) {
  const draft = await fixedDraft(f, key, 'api_spec');
  const { doc } = draft;
  const schema = idOf(addApiSchema(doc, { name: 'SavedPosting' }));
  const field = idOf(addApiField(doc, { parent: schema, name: 'id' }));
  const save = idOf(addApiEndpoint(doc, { method: 'post', path: '/saves' }));
  addApiResponse(doc, { parent: save, status: 201, schema });
  await draft.save();
  return { draft, schema, field, save };
}

/** `saved_posting` { id, memo } */
export async function savesTable(f: QaCaseFixture, key: string) {
  const draft = await fixedDraft(f, key, 'erd');
  const table = idOf(addErdTable(draft.doc, { name: 'saved_posting' }, ORIGIN));
  const [id, memo] = ['id', 'memo'].map((name) =>
    idOf(addErdColumn(draft.doc, { parent: table, name })),
  ) as [string, string];
  await draft.save();
  return { draft, table, id, memo };
}
