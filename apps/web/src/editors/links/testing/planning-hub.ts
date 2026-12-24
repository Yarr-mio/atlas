import {
  addPolicyRow,
  addPolicyTable,
  addPrdRow,
  addScreenNode,
  ensureSchemaVersion,
  seedFlow,
  seedIa,
  seedPrd,
  selectFlowCanvas,
  selectFlows,
  selectIaNodes,
  selectPolicyTable,
  setPolicyCell,
  setPrdCell,
} from '@polaris/doc-model';
import { type PlanningKind, PolicyColumnRole } from '@polaris/schema';
import * as Y from 'yjs';
import { notifyDocumentSaved } from '@/shared/realtime/document-saves';

/** 기획 문서 종류 → 문서 id(planning-documents 응답 · 문서 연결 이름) */
export const DOC: Readonly<Record<PlanningKind, string>> = {
  prd: '00000000-0000-4000-8000-0000000000a1',
  ia: '00000000-0000-4000-8000-0000000000a2',
  policy: '00000000-0000-4000-8000-0000000000a3',
  flow: '00000000-0000-4000-8000-0000000000a4',
  screens: '00000000-0000-4000-8000-0000000000a5',
};
export const FR_1 = '00000000-0000-4000-8000-000000000001';

/** 서버에 저장된 문서(문서 id → Y.Doc). 연결마다 여기서 받고 고친 것을 돌려 보낸다 */
const stores = new Map<string, Y.Doc>();

/** 서버 저장을 붙잡아 둔 동안 문서에서 온 변경(문서 id → 업데이트). null이면 바로 저장 · 투영하고 알린다 */
let held: Map<string, Uint8Array[]> | null = null;

/** 서버처럼 저장 · 투영하고 그 문서의 저장 알림(SSE projection)을 보낸다 */
function save(name: string, update: Uint8Array, origin: unknown): void {
  if (held) {
    held.set(name, [...(held.get(name) ?? []), update]);
    return;
  }
  const store = stores.get(name);
  if (store) {
    Y.applyUpdate(store, update, origin);
    notifyDocumentSaved(name);
  }
}

/** 지금부터 문서 변경을 서버가 저장 · 투영하지 않은 채로 둔다(저장 지연 흉내) */
export function holdSaves(): void {
  held = new Map();
}

/** 붙잡아 둔 변경을 저장 · 투영하고 알린다 */
export function releaseSaves(): void {
  const pending = held ?? new Map<string, Uint8Array[]>();
  held = null;
  for (const [name, updates] of pending) {
    for (const update of updates) {
      save(name, update, null);
    }
  }
}

interface HubProviderOptions {
  name: string;
  document: Y.Doc;
  onSynced?: (data: { state: boolean }) => void;
  onStatus?: (data: { status: string }) => void;
}

/**
 * 서버 없이 문서 연결을 흉내 내는 provider(vi.mock용): 저장된 문서 내용을 받고, 이 문서와 저장본이 바뀐 것을
 * 서로 주고받는다. 다른 문서로 갔다 와도 내용이 남고, 읽기만 하는 연결(화면 설계 · 흐름)도 바로 바뀐다
 */
export function hubProvider(connectedStatus: string) {
  return class HubProvider {
    readonly awareness = null;
    private readonly stop: () => void;

    constructor({ name, document, onSynced, onStatus }: HubProviderOptions) {
      const store = stores.get(name) ?? new Y.Doc();
      stores.set(name, store);
      Y.applyUpdate(document, Y.encodeStateAsUpdate(store), store);
      const up = (update: Uint8Array, origin: unknown) => {
        if (origin !== store) {
          save(name, update, document);
        }
      };
      const down = (update: Uint8Array, origin: unknown) => {
        if (origin !== document) {
          Y.applyUpdate(document, update, store);
        }
      };
      document.on('update', up);
      store.on('update', down);
      this.stop = () => {
        document.off('update', up);
        store.off('update', down);
      };
      queueMicrotask(() => {
        onStatus?.({ status: connectedStatus });
        onSynced?.({ state: true });
      });
    }

    destroy(): void {
      this.stop();
    }
  };
}

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

/** PRD: FR-01 공고 저장 */
function seedPrdStore(): Y.Doc {
  const doc = newDoc();
  seedPrd(doc, { product: '알림톡', author: '민석', writtenOn: '2026-12-17' });
  addPrdRow(doc, 'functional', undefined, () => FR_1);
  setPrdCell(doc, { rowId: FR_1, column: 'title' }, '공고 저장');
  return doc;
}

const POLICY_ROWS = [
  ['P-1', '회원 보관'],
  ['P-2', '탈퇴 보관'],
] as const;

/** 정책 표 "회원": 1행 P-1 회원 보관, 2행 P-2 탈퇴 보관 */
function seedPolicyStore() {
  const doc = newDoc();
  const { tableId, rowId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  const rows = [rowId ?? '', addPolicyRow(doc, tableId) ?? ''];
  const columns = selectPolicyTable(doc, tableId)?.columns ?? [];
  const columnOf = (role: PolicyColumnRole) =>
    columns.find((column) => column.role === role)?.id ?? '';
  POLICY_ROWS.forEach(([code, name], index) => {
    const row = rows[index] ?? '';
    const cell = (role: PolicyColumnRole, text: string) =>
      setPolicyCell(doc, { rowId: row, columnId: columnOf(role) }, text);
    cell(PolicyColumnRole.enum.code, code);
    cell(PolicyColumnRole.enum.name, name);
  });
  return { doc, row: rows[0] ?? '' };
}

const PHONE = { width: 390, height: 844 };

/** 화면 AL-01 공고 목록, AL-02 공고 상세(안에 "저장" 버튼) */
function seedScreensStore() {
  const doc = newDoc();
  const add = (input: Parameters<typeof addScreenNode>[1]) =>
    addScreenNode(doc, input) ?? '';
  add({
    type: 'frame',
    parent: null,
    rect: { x: 0, y: 0, ...PHONE },
    name: '공고 목록',
    screenId: 'AL-01',
  });
  const detail = add({
    type: 'frame',
    parent: null,
    rect: { x: 500, y: 0, ...PHONE },
    name: '공고 상세',
    screenId: 'AL-02',
  });
  const save = add({
    type: 'rectangle',
    parent: detail,
    rect: { x: 40, y: 700, width: 300, height: 48 },
    name: '저장',
  });
  return { doc, detail, save };
}

/** 채운 문서의 항목 id */
export interface HubIds {
  /** IA 최상위 "알림톡" */
  root: string;
  /** 정책 1행(P-1 회원 보관) */
  policyRow: string;
  /** 흐름 1의 `시작` 단계 */
  step: string;
  /** 화면 AL-02 공고 상세와 그 안 "저장" */
  detail: string;
  save: string;
}

/** 다섯 문서를 새로 채운다(테스트마다). IA는 최상위 하나, 흐름은 "흐름 1"과 `시작` */
export function seedStores(): HubIds {
  stores.clear();
  held = null;
  const ia = newDoc();
  seedIa(ia, '알림톡');
  const flow = newDoc();
  seedFlow(flow);
  const flowId = selectFlows(flow)[0]?.id ?? '';
  const policy = seedPolicyStore();
  const screens = seedScreensStore();
  stores.set(DOC.prd, seedPrdStore());
  stores.set(DOC.ia, ia);
  stores.set(DOC.policy, policy.doc);
  stores.set(DOC.flow, flow);
  stores.set(DOC.screens, screens.doc);
  return {
    root: selectIaNodes(ia)[0]?.id ?? '',
    policyRow: policy.row,
    step: selectFlowCanvas(flow, flowId).steps[0]?.id ?? '',
    detail: screens.detail,
    save: screens.save,
  };
}

/** 기획 문서가 아닌 문서(공통 문서)의 저장본을 넣는다 */
export function seedStore(documentId: string, doc: Y.Doc): void {
  stores.set(documentId, doc);
}

/** 저장된 그 종류 문서 */
export function store(kind: PlanningKind): Y.Doc {
  const doc = stores.get(DOC[kind]);
  if (!doc) {
    throw new Error(`${kind} 문서가 없다`);
  }
  return doc;
}
