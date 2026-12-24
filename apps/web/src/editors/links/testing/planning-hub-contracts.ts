import {
  addApiEndpoint,
  addErdTable,
  ensureSchemaVersion,
  type FixedDocEdit,
} from '@polaris/doc-model';
import {
  ApiMethod,
  ContractKind,
  DevDocKind,
  type FixedDevDocKind,
} from '@polaris/schema';
import * as Y from 'yjs';
import { seedStore } from '@/editors/links/testing/planning-hub';
import { devHub } from '@/editors/links/testing/planning-hub-dev';
import { fakeCommonDocs } from '@/shared/testing/fake-dev-docs';

const API_BODY = '00000000-0000-4000-8000-0000000000c1';
const ERD_BODY = '00000000-0000-4000-8000-0000000000d1';
const TABLE_SIZE = { width: 240, height: 120 };

interface ContractSeed {
  kind: FixedDevDocKind;
  itemKind: ContractKind;
  documentId: string;
  names: readonly string[];
  add: (doc: Y.Doc, name: string) => FixedDocEdit;
}

function addedId(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

/** 공통 문서 저장본과, 서버가 투영한 그 항목 목록을 채운다(resetDevHub 뒤) */
function seedContract(seed: ContractSeed): void {
  const { kind, itemKind, documentId, names, add } = seed;
  if (devHub.docs.common.length === 0) {
    devHub.docs.common = fakeCommonDocs();
  }
  const common = devHub.docs.common.find((item) => item.kind === kind);
  const devDocId = common?.id ?? '';
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  devHub.contracts.push({
    documentId,
    devDocId,
    title: common?.title ?? '',
    owners: [],
    items: names.map((label) => ({
      itemKey: addedId(add(doc, label)),
      kind: itemKind,
      label,
      contentHash: '',
      deleted: false,
    })),
  });
  devHub.docs.bodies = { ...devHub.docs.bodies, [devDocId]: documentId };
  seedStore(documentId, doc);
}

/** API 명세: 이름은 `POST /saves` */
export function seedApi(names: readonly string[]): void {
  seedContract({
    kind: DevDocKind.enum.api_spec,
    itemKind: ContractKind.enum.endpoint,
    documentId: API_BODY,
    names,
    add: (doc, name) => {
      const [method = '', path = ''] = name.split(' ');
      return addApiEndpoint(doc, {
        method: ApiMethod.parse(method.toLowerCase()),
        path,
      });
    },
  });
}

/** ERD: 이름은 `saved_posting` */
export function seedErd(names: readonly string[]): void {
  seedContract({
    kind: DevDocKind.enum.erd,
    itemKind: ContractKind.enum.erd_table,
    documentId: ERD_BODY,
    names,
    add: (doc, name) =>
      addErdTable(doc, { name }, { x: 0, y: 0, ...TABLE_SIZE }),
  });
}

/** 그 이름의 엔드포인트 · 테이블을 가리키는 연결 대상 */
export function contractItem(name: string) {
  for (const { documentId, items } of devHub.contracts) {
    const item = items.find(({ label }) => label === name);
    if (item) {
      return { targetDocument: documentId, targetItem: item.itemKey };
    }
  }
  throw new Error(`${name}이 없다`);
}
