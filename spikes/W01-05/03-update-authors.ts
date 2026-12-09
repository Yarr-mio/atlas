// 확인: 업데이트를 보낸 사용자를 저장 시점까지 모으는 방법 (L2)
import * as Y from "yjs";
import type { Document } from "@hocuspocus/server";
import { check, connect, section, sleep, startServer, STORE_MAX_DEBOUNCE_MS, waitFor } from "./common.ts";

const DOC = "doc-authors";
const SLOW_STORE_MS = 150;

interface Ctx {
  user: string;
}

// 방법 1: onChange에서 문서별 Set에 모으고 onStoreDocument 시작 시 꺼내 비운다
const pendingAuthors = new Map<string, Set<string>>();
// 방법 2: afterTransaction에서 anchor(블록 id)별로 모은다
const pendingByAnchor = new Map<string, Map<string, Set<string>>>();

const storeLog: { authors: string[]; byAnchor: Record<string, string[]> }[] = [];
let failNextStore = false;
let slowStore = false;

function originUser(origin: unknown): string | null {
  if (typeof origin === "string") return origin;
  const o = origin as { source?: string; connection?: { context: Ctx }; context?: Ctx } | null;
  if (o?.source === "connection") return o.connection!.context.user;
  if (o?.source === "local") return o.context?.user ?? null;
  return null;
}

function anchorOf(type: Y.AbstractType<unknown>, key: string | null): string | null {
  let cur = type;
  let k = key;
  while (cur._item !== null) {
    k = cur._item.parentSub;
    cur = cur._item.parent as Y.AbstractType<unknown>;
  }
  return cur.doc?.getMap("blocks") === cur ? k : null;
}

function trackAnchors(document: Document) {
  document.on("afterTransaction", (tr: Y.Transaction) => {
    const user = originUser(tr.origin);
    if (user === null) return;
    const perDoc = pendingByAnchor.get(document.name) ?? new Map<string, Set<string>>();
    pendingByAnchor.set(document.name, perDoc);
    tr.changed.forEach((keys, type) => {
      keys.forEach((key) => {
        const anchor = anchorOf(type, key);
        if (anchor === null) return;
        const set = perDoc.get(anchor) ?? new Set<string>();
        set.add(user);
        perDoc.set(anchor, set);
      });
    });
  });
}

const server = await startServer({
  async onAuthenticate({ token }) {
    return { user: token } satisfies Ctx;
  },
  async afterLoadDocument({ document }) {
    trackAnchors(document);
  },
  async onChange({ documentName, context }) {
    const set = pendingAuthors.get(documentName) ?? new Set<string>();
    set.add((context as Ctx).user);
    pendingAuthors.set(documentName, set);
  },
  async onStoreDocument({ documentName }) {
    const authors = pendingAuthors.get(documentName) ?? new Set<string>();
    const byAnchor = pendingByAnchor.get(documentName) ?? new Map<string, Set<string>>();
    pendingAuthors.delete(documentName);
    pendingByAnchor.delete(documentName);
    try {
      if (slowStore) await sleep(SLOW_STORE_MS);
      if (failNextStore) {
        failNextStore = false;
        throw new Error("DB down");
      }
      storeLog.push({
        authors: [...authors].sort(),
        byAnchor: Object.fromEntries([...byAnchor].map(([k, v]) => [k, [...v].sort()])),
      });
    } catch (e) {
      // 저장 실패 시 꺼낸 목록을 되돌려 놓아야 다음 저장에 포함된다
      authors.forEach((u) => pendingAuthors.set(documentName, (pendingAuthors.get(documentName) ?? new Set()).add(u)));
      byAnchor.forEach((users, anchor) => {
        const perDoc = pendingByAnchor.get(documentName) ?? new Map<string, Set<string>>();
        users.forEach((u) => perDoc.set(anchor, (perDoc.get(anchor) ?? new Set()).add(u)));
        pendingByAnchor.set(documentName, perDoc);
      });
      throw e;
    }
  },
});

const kim = await connect(server, DOC, "user:kim");
const kang = await connect(server, DOC, "user:kang");
const agent = await server.hocuspocus.openDirectConnection(DOC, { user: "agent:tok1" } satisfies Ctx);
const flush = () => sleep(STORE_MAX_DEBOUNCE_MS + 200);

function setBlock(doc: Y.Doc, id: string, title: string) {
  const blocks = doc.getMap<Y.Map<unknown>>("blocks");
  if (!blocks.has(id)) blocks.set(id, new Y.Map());
  blocks.get(id)!.set("title", title);
}

section("3-1. 한 저장 구간에 세 명(사람 2 + 에이전트)이 수정");
storeLog.length = 0;
setBlock(kim.doc, "FR-01", "kim");
setBlock(kang.doc, "FR-02", "kang");
await agent.transact((doc) => setBlock(doc, "FR-02", "agent"));
await flush();
check("저장 1번에 세 명 모두", storeLog.length === 1 && storeLog[0].authors.length === 3, JSON.stringify(storeLog[0]?.authors));
check(
  "anchor별 작성자",
  storeLog[0]?.byAnchor["FR-01"]?.join() === "user:kim" && storeLog[0]?.byAnchor["FR-02"]?.join() === "agent:tok1,user:kang",
  JSON.stringify(storeLog[0]?.byAnchor),
);

section("3-2. 다음 구간에는 이전 작성자가 섞이지 않음");
storeLog.length = 0;
setBlock(kim.doc, "FR-03", "kim2");
await flush();
check("kim만", JSON.stringify(storeLog[0]?.authors) === JSON.stringify(["user:kim"]), JSON.stringify(storeLog[0]));

section("3-3. 저장(느림) 도중 들어온 수정은 다음 저장으로");
storeLog.length = 0;
slowStore = true;
setBlock(kim.doc, "FR-04", "kim3");
await waitFor(() => pendingAuthors.has(DOC));
await waitFor(() => !pendingAuthors.has(DOC));
setBlock(kang.doc, "FR-05", "kang2");
await flush();
await flush();
slowStore = false;
check(
  "두 번 저장, 각각 자기 작성자만",
  storeLog.length === 2 && storeLog[0].authors.join() === "user:kim" && storeLog[1].authors.join() === "user:kang",
  JSON.stringify(storeLog.map((s) => s.authors)),
);

section("3-4. 저장 실패 → 다음 저장에 작성자 포함");
storeLog.length = 0;
failNextStore = true;
setBlock(kang.doc, "FR-06", "kang3");
await flush();
const failedStores = storeLog.length;
setBlock(kim.doc, "FR-07", "kim4");
await flush();
check(
  "실패 후 Hocuspocus는 자동 재시도하지 않음 — 다음 변경 때 저장되며 작성자 보존",
  failedStores === 0 && storeLog[0]?.authors.join() === "user:kang,user:kim",
  JSON.stringify(storeLog.map((s) => s.authors)),
);

kim.provider.destroy();
kang.provider.destroy();
await agent.disconnect();
await server.destroy();
