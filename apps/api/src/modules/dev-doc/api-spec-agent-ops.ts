import { HttpStatus } from '@nestjs/common';
import {
  addApiEndpoint,
  addApiField,
  addApiParam,
  addApiResponse,
  addApiSchema,
  apiEndpointName,
  type ApiEndpointView,
  deleteFixedItem,
  DocShare,
  type FixedDocEdit,
  selectApiSpec,
  setApiEndpointError,
  setApiEndpointTag,
  updateApiEndpoint,
  updateApiSchema,
} from '@polaris/doc-model';
import {
  type ApiAuth,
  type ApiMethod,
  type ApiParamIn,
  type ApiSchemaKind,
  type ApiStatus,
  type DocumentInverseOp,
  ErrorCode,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';

const EditReason = {
  Duplicate: 'duplicate',
  Invalid: 'invalid',
} as const;

export interface UpsertParamInput {
  in?: ApiParamIn;
  name: string;
  dataType?: string;
  required?: boolean;
  description?: string;
}
export interface UpsertFieldInput {
  name: string;
  dataType?: string;
  required?: boolean;
  nullable?: boolean;
  description?: string;
  ref?: string | null;
}
export interface UpsertResponseInput {
  status: number;
  schema?: string | null;
  example?: string;
  fields?: UpsertFieldInput[];
}

export interface UpsertEndpointInput {
  endpointId?: string;
  method: ApiMethod;
  path: string;
  summary?: string;
  description?: string;
  repoAlias?: string | null;
  status?: ApiStatus;
  auth?: ApiAuth;
  requestContentType?: string;
  requestSchema?: string | null;
  requestExample?: string;
  tags?: string[];
  errors?: string[];
  params?: UpsertParamInput[];
  responses?: UpsertResponseInput[];
  requestFields?: UpsertFieldInput[];
}

export interface UpsertSchemaInput {
  schemaId?: string;
  name: string;
  kind?: ApiSchemaKind;
  description?: string;
  erdTable?: string | null;
  fields?: UpsertFieldInput[];
}

const VALIDATION_ERROR = 'API 명세 항목 검증에 실패했습니다.';

function assertEdit(edit: FixedDocEdit): string {
  if (edit.ok) {
    return edit.id;
  }
  const isDuplicate = edit.reason === EditReason.Duplicate;
  const message = isDuplicate
    ? `이미 존재하는 항목입니다(${edit.existing}).`
    : edit.reason === EditReason.Invalid
      ? `${VALIDATION_ERROR} (${edit.fields.join(', ')})`
      : '참조하는 부모 항목을 찾을 수 없습니다.';
  throw new AppError(
    ErrorCode.DocumentValidationFailed,
    isDuplicate ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST,
    message,
  );
}

function recordRestore(doc: Y.Doc, id: string, ops: DocumentInverseOp[]): void {
  const item = doc.getMap<Y.Map<unknown>>(DocShare.Items).get(id);
  if (item) {
    ops.push({
      kind: 'ydoc_item_restore',
      itemId: id,
      previousFields: { ...item.toJSON() },
    });
  }
}

function replaceChildren(
  doc: Y.Doc,
  existingIds: readonly string[],
  ops: DocumentInverseOp[],
): void {
  for (const childId of existingIds) {
    recordRestore(doc, childId, ops);
    deleteFixedItem(doc, childId);
  }
}

function addFields(
  doc: Y.Doc,
  parent: string,
  fields: readonly UpsertFieldInput[],
  ops: DocumentInverseOp[],
): void {
  for (const field of fields) {
    const id = assertEdit(addApiField(doc, { parent, ...field }));
    ops.push({ kind: 'ydoc_item_delete', itemId: id });
  }
}

function addEndpointChildren(
  doc: Y.Doc,
  endpointId: string,
  input: UpsertEndpointInput,
  ops: DocumentInverseOp[],
): void {
  for (const param of input.params ?? []) {
    const id = assertEdit(addApiParam(doc, { parent: endpointId, ...param }));
    ops.push({ kind: 'ydoc_item_delete', itemId: id });
  }
  if (input.requestFields) {
    addFields(doc, endpointId, input.requestFields, ops);
  }
  for (const response of input.responses ?? []) {
    const respId = assertEdit(
      addApiResponse(doc, {
        parent: endpointId,
        status: response.status,
        schema: response.schema,
        example: response.example,
      }),
    );
    ops.push({ kind: 'ydoc_item_delete', itemId: respId });
    if (response.fields) {
      addFields(doc, respId, response.fields, ops);
    }
  }
}

function syncSetCells(
  doc: Y.Doc,
  endpointId: string,
  current: { tags: readonly string[]; errors: readonly string[] },
  input: UpsertEndpointInput,
): void {
  if (input.tags) {
    const next = new Set(input.tags.map((t) => t.trim()).filter(Boolean));
    for (const tag of current.tags) {
      if (!next.has(tag)) {
        setApiEndpointTag(doc, endpointId, { tag, on: false });
      }
    }
    for (const tag of next) {
      setApiEndpointTag(doc, endpointId, { tag, on: true });
    }
  }
  if (input.errors) {
    const next = new Set(input.errors);
    for (const code of current.errors) {
      if (!next.has(code)) {
        setApiEndpointError(doc, endpointId, { errorCode: code, on: false });
      }
    }
    for (const errorCode of next) {
      setApiEndpointError(doc, endpointId, { errorCode, on: true });
    }
  }
}

function pickDefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

function endpointPatch(input: UpsertEndpointInput) {
  return {
    method: input.method,
    path: input.path,
    ...pickDefined({
      summary: input.summary,
      description: input.description,
      repoAlias: input.repoAlias,
      status: input.status,
      auth: input.auth,
      requestContentType: input.requestContentType,
      requestSchema: input.requestSchema,
      requestExample: input.requestExample,
    }),
  };
}

function replaceEndpointChildren(
  doc: Y.Doc,
  existing: ApiEndpointView,
  input: UpsertEndpointInput,
  ops: DocumentInverseOp[],
): void {
  if (input.params)
    replaceChildren(
      doc,
      existing.params.map((p) => p.id),
      ops,
    );
  if (input.requestFields)
    replaceChildren(
      doc,
      existing.requestFields.map((f) => f.id),
      ops,
    );
  if (input.responses) {
    const ids = existing.responses.flatMap((r) => [
      r.id,
      ...r.fields.map((f) => f.id),
    ]);
    replaceChildren(doc, ids, ops);
  }
}

/** API 명세 엔드포인트 추가/수정 + 역연산 생성 */
export function applyUpsertEndpoint(
  doc: Y.Doc,
  input: UpsertEndpointInput,
): {
  mode: 'created' | 'updated';
  endpointId: string;
  inverseOps: DocumentInverseOp[];
} {
  const ops: DocumentInverseOp[] = [];
  const name = apiEndpointName({ method: input.method, path: input.path });
  const existing = selectApiSpec(doc).endpoints.find((ep) =>
    input.endpointId ? ep.id === input.endpointId : ep.name === name,
  );
  const patch = endpointPatch(input);

  if (!existing) {
    const endpointId = assertEdit(addApiEndpoint(doc, patch));
    ops.push({ kind: 'ydoc_item_delete', itemId: endpointId });
    syncSetCells(doc, endpointId, { tags: [], errors: [] }, input);
    addEndpointChildren(doc, endpointId, input, ops);
    return { mode: 'created', endpointId, inverseOps: ops };
  }

  recordRestore(doc, existing.id, ops);
  assertEdit(updateApiEndpoint(doc, existing.id, patch));
  syncSetCells(doc, existing.id, existing, input);
  replaceEndpointChildren(doc, existing, input, ops);
  addEndpointChildren(doc, existing.id, input, ops);
  return { mode: 'updated', endpointId: existing.id, inverseOps: ops };
}

/** API 명세 공용 스키마 추가/수정 + 역연산 생성 */
export function applyUpsertSchema(
  doc: Y.Doc,
  input: UpsertSchemaInput,
): {
  mode: 'created' | 'updated';
  schemaId: string;
  inverseOps: DocumentInverseOp[];
} {
  const ops: DocumentInverseOp[] = [];
  const existing = selectApiSpec(doc).schemas.find((s) =>
    input.schemaId ? s.id === input.schemaId : s.name === input.name,
  );
  const patch = {
    name: input.name,
    ...pickDefined({
      kind: input.kind,
      description: input.description,
      erdTable: input.erdTable,
    }),
  };

  if (!existing) {
    const schemaId = assertEdit(addApiSchema(doc, patch));
    ops.push({ kind: 'ydoc_item_delete', itemId: schemaId });
    if (input.fields) {
      addFields(doc, schemaId, input.fields, ops);
    }
    return { mode: 'created', schemaId, inverseOps: ops };
  }

  recordRestore(doc, existing.id, ops);
  assertEdit(updateApiSchema(doc, existing.id, patch));
  if (input.fields) {
    replaceChildren(
      doc,
      existing.fields.map((f) => f.id),
      ops,
    );
    addFields(doc, existing.id, input.fields, ops);
  }
  return { mode: 'updated', schemaId: existing.id, inverseOps: ops };
}
