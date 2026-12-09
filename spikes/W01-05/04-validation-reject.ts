// 확인: 저장 시 검증 실패를 클라이언트에 알리는 경로
import * as Y from "yjs";
import * as decoding from "lib0/decoding";
import { check, connect, section, sleep, startServer, STORE_MAX_DEBOUNCE_MS, waitFor } from "./common.ts";

const MAX_TITLE = 20;
const LOOP_WINDOW_MS = 6000;

interface Ctx {
  user: string;
}

const MESSAGE_SYNC = 0;
const MESSAGE_SYNC_REPLY = 4;
const SYNC_STEP2 = 1;
const SYNC_UPDATE = 2;

// Hocuspocus 메시지(문서 이름 + 타입 + y-protocols sync)에서 Yjs 업데이트만 꺼낸다
function extractUpdate(raw: Uint8Array): Uint8Array | null {
  const d = decoding.createDecoder(raw);
  decoding.readVarString(d);
  const type = decoding.readVarUint(d);
  if (type !== MESSAGE_SYNC && type !== MESSAGE_SYNC_REPLY) return null;
  const syncType = decoding.readVarUint(d);
  return syncType === SYNC_STEP2 || syncType === SYNC_UPDATE ? decoding.readVarUint8Array(d) : null;
}

function wouldBeValid(doc: Y.Doc, update: Uint8Array): boolean {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
  Y.applyUpdate(copy, update);
  return isValid(copy);
}

const titleOf = (doc: Y.Doc) => doc.getMap<string>("meta").get("title") ?? "";
const isValid = (doc: Y.Doc) => titleOf(doc).length <= MAX_TITLE;

let rejections = 0;
let mode: "notify" | "reject-message" | "repair" = "notify";
const stored: string[] = [];
let lastGood = "";

const server = await startServer({
  async onAuthenticate({ token, connectionConfig }) {
    if (token === "user:viewer") connectionConfig.readOnly = true;
    return { user: token } satisfies Ctx;
  },
  async beforeHandleMessage({ document, update }) {
    if (mode !== "reject-message") return;
    const yUpdate = extractUpdate(update);
    if (yUpdate !== null && !wouldBeValid(document, yUpdate)) {
      rejections += 1;
      throw Object.assign(new Error("invalid"), { code: 4400, reason: "validation-failed" });
    }
  },
  async onChange({ document, context }) {
    if (mode !== "repair" || isValid(document)) return;
    const user = (context as Ctx).user;
    // 서버가 보정 트랜잭션을 적용하고 보낸 사람에게만 이유를 알린다
    document.transact(() => document.getMap("meta").set("title", lastGood), "server:repair");
    document.getConnections().forEach((c) => {
      if ((c.context as Ctx).user === user) c.sendStateless(JSON.stringify({ type: "repaired", field: "title", max: MAX_TITLE }));
    });
  },
  async onStoreDocument({ document }) {
    if (!isValid(document)) {
      document.broadcastStateless(JSON.stringify({ type: "store-rejected", field: "title", max: MAX_TITLE }));
      return;
    }
    lastGood = titleOf(document);
    stored.push(lastGood);
  },
});
const flush = () => sleep(STORE_MAX_DEBOUNCE_MS + 200);
const setTitle = (doc: Y.Doc, v: string) => doc.getMap("meta").set("title", v);
const LONG = "x".repeat(MAX_TITLE + 1);

section("4-1. 저장 훅에서 검증 실패 → broadcastStateless로 알림");
{
  const a = await connect(server, "doc-notify", "user:a");
  const b = await connect(server, "doc-notify", "user:b");
  setTitle(a.doc, "ok");
  await flush();
  setTitle(a.doc, LONG);
  const ms = await waitFor(() => a.stateless.length > 0 && b.stateless.length > 0);
  check("모든 클라이언트가 이유를 받음", true, `${ms.toFixed(0)}ms(저장 debounce 포함), payload=${a.stateless[0]}`);
  check("저장 안 됨, 하지만 잘못된 값은 이미 모두에게 퍼짐", stored.at(-1) === "ok" && titleOf(b.doc) === LONG, `b.title 길이=${titleOf(b.doc).length}`);
  a.provider.destroy();
  b.provider.destroy();
}

section("4-2. beforeHandleMessage에서 거부(throw) → 연결 끊김");
{
  mode = "reject-message";
  const bad = await connect(server, "doc-reject", "user:bad");
  const other = await connect(server, "doc-reject", "user:other");
  setTitle(bad.doc, LONG);
  await sleep(LOOP_WINDOW_MS);
  const serverTitle = titleOf(server.hocuspocus.documents.get("doc-reject")!);
  check("서버·다른 사람에게는 적용 안 됨", serverTitle === "" && titleOf(other.doc) === "", `server.title="${serverTitle}"`);
  check(
    "보낸 사람은 로컬에 잘못된 값이 남아 갈라짐",
    titleOf(bad.doc) === LONG,
    `${LOOP_WINDOW_MS}ms 동안 close ${bad.closes}회, 서버 거부 ${rejections}회, 소켓 status=${bad.provider.configuration.websocketProvider.status}`,
  );
  bad.doc.getMap("meta").set("note", "after-reject");
  await sleep(500);
  check(
    "거부 뒤 보낸 정상 수정은 전달되지 않음(문서 연결만 닫히고 자동 재참여 없음)",
    other.doc.getMap("meta").get("note") === undefined,
    `other.note=${other.doc.getMap("meta").get("note")}, provider.isSynced=${bad.provider.isSynced}`,
  );
  bad.provider.destroy();
  other.provider.destroy();
  mode = "notify";
}

section("4-3. readOnly 연결의 쓰기");
{
  const viewer = await connect(server, "doc-ro", "user:viewer");
  const other = await connect(server, "doc-ro", "user:other");
  setTitle(viewer.doc, "viewer wrote");
  await sleep(300);
  check(
    "서버가 조용히 버림, 보낸 쪽만 값이 남음",
    titleOf(other.doc) === "" && titleOf(viewer.doc) === "viewer wrote",
    `viewer.unsyncedChanges=${viewer.provider.unsyncedChanges}, closes=${viewer.closes}`,
  );
  viewer.provider.destroy();
  other.provider.destroy();
}

section("4-4. 서버 보정 트랜잭션(onChange) + 보낸 사람에게만 알림");
{
  mode = "repair";
  lastGood = "";
  const a = await connect(server, "doc-repair", "user:a");
  const b = await connect(server, "doc-repair", "user:b");
  setTitle(a.doc, "good");
  await flush();
  let bSawInvalid = false;
  b.doc.getMap("meta").observe(() => {
    if (!isValid(b.doc)) bSawInvalid = true;
  });
  setTitle(a.doc, LONG);
  const ms = await waitFor(() => titleOf(a.doc) === "good" && titleOf(b.doc) === "good" && a.stateless.length > 0);
  await flush();
  check("모두 마지막 정상 값으로 수렴", true, `${ms.toFixed(0)}ms, a 알림=${a.stateless[0]}, b 알림 ${b.stateless.length}건`);
  check("다른 사람에게는 잘못된 값이 보이지 않음(같은 flush에 합쳐짐)", !bSawInvalid, `bSawInvalid=${bSawInvalid}`);
  check("저장된 값은 항상 정상", stored.every((s) => s.length <= MAX_TITLE), JSON.stringify(stored.slice(-2)));
  a.provider.destroy();
  b.provider.destroy();
}

await server.destroy();
