// 확인: Hocuspocus 서버 측 Y.Doc 적용 API(openDirectConnection)와 저장 훅 동작
import * as Y from "yjs";
import { check, connect, section, sleep, startServer, STORE_MAX_DEBOUNCE_MS, waitFor } from "./common.ts";

const DOC = "doc-1";
const BURST = 10;

const loads: string[] = [];
const stores: { name: string; at: number; origin: unknown }[] = [];
const changes: unknown[] = [];

const server = await startServer({
  async onLoadDocument({ documentName }) {
    loads.push(documentName);
  },
  async onChange({ transactionOrigin }) {
    changes.push(transactionOrigin);
  },
  async onStoreDocument({ documentName, lastTransactionOrigin }) {
    stores.push({ name: documentName, at: performance.now(), origin: lastTransactionOrigin });
  },
});
const hp = server.hocuspocus;

section("1-1. 열린 문서에 openDirectConnection으로 쓰기");
const a = await connect(server, DOC);
const b = await connect(server, DOC);
const dc = await hp.openDirectConnection(DOC, { user: "agent:tok1" });
check("이미 열린 문서는 다시 로드하지 않음", loads.filter((n) => n === DOC).length === 1, `onLoadDocument ${loads.length}회`);

const t0 = performance.now();
await dc.transact((doc) => doc.getMap("blocks").set("b1", "from-agent"));
const syncedInTransact = performance.now() - t0;
await waitFor(() => a.doc.getMap("blocks").get("b1") === "from-agent" && b.doc.getMap("blocks").get("b1") === "from-agent");
const toClients = performance.now() - t0;
check("두 클라이언트에 전달", true, `transact ${syncedInTransact.toFixed(2)}ms, 클라이언트 도착 ${toClients.toFixed(1)}ms`);
const lastChange = changes.at(-1) as { source?: string; context?: { user?: string } };
check(
  "onChange transactionOrigin = { source: 'local', context }",
  lastChange?.source === "local" && lastChange.context?.user === "agent:tok1",
  JSON.stringify(lastChange),
);

section("1-2. 저장 훅: debounce로 묶임");
stores.length = 0;
const burstStart = performance.now();
for (let i = 0; i < BURST; i += 1) await dc.transact((doc) => doc.getMap("blocks").set(`k${i}`, i));
await sleep(STORE_MAX_DEBOUNCE_MS + 200);
check(`transact ${BURST}번 → onStoreDocument`, stores.length === 1, `${stores.length}회, 첫 저장까지 ${(stores[0]?.at - burstStart).toFixed(0)}ms`);
check(
  "onStoreDocument는 lastTransactionOrigin만 받음(누가 바꿨는지 목록 없음)",
  true,
  `lastTransactionOrigin=${JSON.stringify(stores[0]?.origin)}`,
);

section("1-3. disconnect는 즉시 저장을 부름");
stores.length = 0;
await dc.transact((doc) => doc.getMap("blocks").set("last", 1));
const dcStart = performance.now();
await dc.disconnect();
check("disconnect 시 저장", stores.length >= 1, `${stores.length}회, ${(stores[0]?.at - dcStart).toFixed(1)}ms`);

section("1-4. 열려 있지 않은 문서: 로드 → 쓰기 → 저장 → 언로드");
stores.length = 0;
const dc2 = await hp.openDirectConnection("doc-2", { user: "agent:tok1" });
check("onLoadDocument 호출", loads.includes("doc-2"));
await dc2.transact((doc) => doc.getText("body").insert(0, "hello"));
await dc2.disconnect();
await sleep(50);
check("저장 후 메모리에서 내려감", stores.some((s) => s.name === "doc-2") && !hp.documents.has("doc-2"));

section("1-5. origin을 직접 정하고 싶을 때: document.transact(fn, 'agent:<tokenId>')");
stores.length = 0;
const live = hp.documents.get(DOC)!;
const customStart = performance.now();
live.transact(() => live.getMap("blocks").set("raw", "custom-origin"), "agent:tok2");
await waitFor(() => a.doc.getMap("blocks").get("raw") === "custom-origin");
const customArrive = performance.now() - customStart;
await sleep(STORE_MAX_DEBOUNCE_MS + 200);
check("문자열 origin도 브로드캐스트", true, `${customArrive.toFixed(1)}ms`);
check("문자열 origin도 저장 훅 호출", stores.length === 1, `onChange origin=${JSON.stringify(changes.at(-1))}`);

section("1-6. 서버 UndoManager로 '에이전트 마지막 수정 되돌리기'");
const agentUndo = new Y.UndoManager([live.getMap("blocks")], { trackedOrigins: new Set(["agent:tok3"]) });
live.transact(() => live.getMap("blocks").set("agentKey", "v1"), "agent:tok3");
agentUndo.undo();
await waitFor(() => !a.doc.getMap("blocks").has("agentKey"));
check("서버 쪽 undo가 클라이언트에 반영", true);

a.provider.destroy();
b.provider.destroy();
await server.destroy();
