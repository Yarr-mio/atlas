// 확인: openDirectConnection + 사본 검증 후 차이만 적용하는 경로 (에이전트 MCP 쓰기)
import * as Y from "yjs";
import type { DirectConnection } from "@hocuspocus/server";
import { check, connect, section, sleep, startServer, waitFor } from "./common.ts";

const MAX_BLOCKS = 5;
const BIG_BLOCKS = 2000;
const BIG_DELETED = 1000;
const BODY_CHARS = 200;
const OPS = 200;
const VALIDATION_DELAY_MS = 30;

type Op = (doc: Y.Doc) => void;
type Validate = (doc: Y.Doc) => string | null;

const blocksOf = (doc: Y.Doc) => doc.getMap<Y.Map<unknown>>("blocks");
const orderOf = (doc: Y.Doc) => doc.getArray<string>("order");

const validate: Validate = (doc) => {
  const ids = orderOf(doc).toArray();
  if (new Set(ids).size !== ids.length) return "duplicate id in order";
  if (ids.some((id) => !blocksOf(doc).has(id))) return "order references missing block";
  if (ids.length > MAX_BLOCKS) return `more than ${MAX_BLOCKS} blocks`;
  return null;
};

function addBlock(id: string, text = ""): Op {
  return (doc) => {
    const m = new Y.Map<unknown>();
    m.set("body", new Y.Text(text));
    blocksOf(doc).set(id, m);
    orderOf(doc).push([id]);
  };
}

function makeCopy(live: Y.Doc, clientID?: number): Y.Doc {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(live));
  // 적용 전에 정하면 Yjs가 "다른 클라이언트가 쓰는 id"로 보고 바꿔 버리므로 적용 뒤에 정한다
  if (clientID !== undefined) copy.clientID = clientID;
  return copy;
}

interface Result {
  ok: boolean;
  error?: string;
  diffBytes?: number;
  capturedBytes?: number;
}

async function agentApply(dc: DirectConnection, op: Op, opts: { clientID?: number; delayMs?: number } = {}): Promise<Result> {
  const live = dc.document!;
  const copy = makeCopy(live, opts.clientID);
  const captured: Uint8Array[] = [];
  copy.on("update", (u: Uint8Array) => captured.push(u));
  op(copy);
  if (opts.delayMs) await sleep(opts.delayMs);
  const error = validate(copy);
  if (error) return { ok: false, error };
  const diff = Y.encodeStateAsUpdate(copy, Y.encodeStateVector(live));
  const minimal = Y.mergeUpdates(captured);
  await dc.transact((doc) => Y.applyUpdate(doc, minimal));
  return { ok: true, diffBytes: diff.byteLength, capturedBytes: minimal.byteLength };
}

const changeOrigins: unknown[] = [];
const server = await startServer({
  async onChange({ transactionOrigin }) {
    changeOrigins.push(transactionOrigin);
  },
});

section("5-1. 정상 연산은 적용, 검증 실패 연산은 라이브 문서에 닿지 않음");
{
  const a = await connect(server, "doc-5-1", "user:a");
  const dc = await server.hocuspocus.openDirectConnection("doc-5-1", { user: "agent:tok1" });
  const r1 = await agentApply(dc, addBlock("FR-01", "hello"));
  await waitFor(() => blocksOf(a.doc).has("FR-01"));
  check("정상 연산 → 클라이언트 도착", r1.ok, `origin=${JSON.stringify(changeOrigins.at(-1))}`);
  const before = changeOrigins.length;
  const r2 = await agentApply(dc, (doc) => orderOf(doc).push(["FR-01"]));
  await sleep(50);
  check("중복 id 연산 → 거부, onChange 없음", !r2.ok && changeOrigins.length === before, r2.error);
  await dc.disconnect();
  a.provider.destroy();
}

section("5-2. 큰 문서에서 비용 (블록 2000개 × 본문 200자, 그중 1000개 건너뛰며 삭제)");
{
  const dc = await server.hocuspocus.openDirectConnection("doc-5-2", { user: "agent:tok1" });
  const live = dc.document!;
  live.transact(() => {
    for (let i = 0; i < BIG_BLOCKS; i += 1) {
      const m = new Y.Map<unknown>();
      m.set("body", new Y.Text("x".repeat(BODY_CHARS)));
      blocksOf(live).set(`b${i}`, m);
    }
    for (let i = 0; i < BIG_DELETED; i += 1) blocksOf(live).delete(`b${i * 2}`);
  });
  const full = Y.encodeStateAsUpdate(live).byteLength;
  const t0 = performance.now();
  const copy = makeCopy(live);
  const tCopy = performance.now() - t0;
  const t1 = performance.now();
  blocksOf(copy).toJSON();
  const tJson = performance.now() - t1;
  const captured: Uint8Array[] = [];
  copy.on("update", (u: Uint8Array) => captured.push(u));
  (blocksOf(copy).get(`b${BIG_BLOCKS - 1}`)!.get("body") as Y.Text).insert(0, "agent ");
  const diff = Y.encodeStateAsUpdate(copy, Y.encodeStateVector(live)).byteLength;
  const minimal = Y.mergeUpdates(captured).byteLength;
  check(
    "사본 만들기·직렬화 비용",
    true,
    `문서 ${(full / 1024).toFixed(0)}KB, 사본 ${tCopy.toFixed(1)}ms, toJSON ${tJson.toFixed(1)}ms`,
  );
  check(
    "encodeStateAsUpdate(사본, 라이브 sv)는 삭제 집합 전체를 포함 → 캡처한 update가 훨씬 작음",
    minimal < diff,
    `상태 벡터 차이 ${diff}B vs 캡처 ${minimal}B`,
  );
  await dc.disconnect();
}

section("5-3. 사본을 만든 뒤 검증 사이에 await가 있으면 동시 수정과 합쳐져 규칙이 깨짐");
{
  const a = await connect(server, "doc-5-3", "user:a");
  const dc = await server.hocuspocus.openDirectConnection("doc-5-3", { user: "agent:tok1" });
  await agentApply(dc, (doc) => ["b1", "b2", "b3", "b4"].forEach((id) => addBlock(id)(doc)));
  await waitFor(() => orderOf(a.doc).length === 4);
  const pending = agentApply(dc, addBlock("agent-5"), { delayMs: VALIDATION_DELAY_MS });
  addBlock("user-5")(a.doc);
  const r = await pending;
  await sleep(50);
  const liveErr = validate(dc.document!);
  check("사본 기준 검증은 통과", r.ok);
  check("합친 라이브 문서도 규칙을 지킴", liveErr === null, `live: ${liveErr}, 블록 ${orderOf(dc.document!).length}개`);
  await dc.disconnect();
  a.provider.destroy();
}

section("5-4. 사본 clientID: 매번 새로 vs 문서별 고정");
{
  const dcNew = await server.hocuspocus.openDirectConnection("doc-5-4-new", { user: "agent:tok1" });
  const dcFixed = await server.hocuspocus.openDirectConnection("doc-5-4-fixed", { user: "agent:tok1" });
  const agentClientID = new Y.Doc().clientID;
  for (let i = 0; i < OPS; i += 1) {
    await agentApply(dcNew, (doc) => blocksOf(doc).set("k", new Y.Map()));
    await agentApply(dcFixed, (doc) => blocksOf(doc).set("k", new Y.Map()), { clientID: agentClientID });
  }
  const svNew = Y.encodeStateVector(dcNew.document!).byteLength;
  const svFixed = Y.encodeStateVector(dcFixed.document!).byteLength;
  check(`연산 ${OPS}번 후 상태 벡터 크기`, svFixed < svNew, `매번 새 clientID ${svNew}B vs 고정 ${svFixed}B`);

  const live = dcFixed.document!;
  const c1 = makeCopy(live, agentClientID);
  const c2 = makeCopy(live, agentClientID);
  blocksOf(c1).set("x", new Y.Map());
  blocksOf(c2).set("y", new Y.Map());
  const u1 = Y.encodeStateAsUpdate(c1, Y.encodeStateVector(live));
  const u2 = Y.encodeStateAsUpdate(c2, Y.encodeStateVector(live));
  await dcFixed.transact((doc) => {
    Y.applyUpdate(doc, u1);
    Y.applyUpdate(doc, u2);
  });
  check(
    "고정 clientID 사본 두 개를 동시에 쓰면 둘 다 적용",
    blocksOf(live).has("x") && blocksOf(live).has("y"),
    `has(x)=${blocksOf(live).has("x")}, has(y)=${blocksOf(live).has("y")}`,
  );
  await dcNew.disconnect();
  await dcFixed.disconnect();
}

await server.destroy();
