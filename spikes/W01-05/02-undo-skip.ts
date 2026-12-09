// 확인: Y.Map(블록) + 순서 Y.Array 구조에서 UndoManager가 다른 사람 변경과 충돌할 때 건너뛰는지
import * as Y from "yjs";
import { check, section } from "./common.ts";

const REMOTE = "remote";
const LOCAL = "local";

interface Peer {
  doc: Y.Doc;
  blocks: Y.Map<Y.Map<unknown>>;
  order: Y.Array<string>;
}

function peer(): Peer {
  const doc = new Y.Doc();
  return { doc, blocks: doc.getMap("blocks"), order: doc.getArray("order") };
}

// 수동 동기화: 동시 편집(오프라인 구간)을 흉내 내려고 sync()를 부를 때만 주고받는다
function pair(deleteFilter?: (item: Y.Item) => boolean) {
  const a = peer();
  const b = peer();
  const sync = () => {
    Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc, Y.encodeStateVector(b.doc)), REMOTE);
    Y.applyUpdate(a.doc, Y.encodeStateAsUpdate(b.doc, Y.encodeStateVector(a.doc)), REMOTE);
  };
  const undoA = new Y.UndoManager([a.blocks, a.order], {
    trackedOrigins: new Set([LOCAL]),
    captureTimeout: 0,
    deleteFilter,
  });
  return { a, b, sync, undoA };
}

function addBlock(p: Peer, id: string, title: string, body = "") {
  p.doc.transact(() => {
    const m = new Y.Map<unknown>();
    m.set("title", title);
    m.set("body", new Y.Text(body));
    p.blocks.set(id, m);
    p.order.push([id]);
  }, LOCAL);
}

function move(p: Peer, id: string, to: number) {
  p.doc.transact(() => {
    const from = p.order.toArray().indexOf(id);
    p.order.delete(from, 1);
    p.order.insert(to, [id]);
  }, LOCAL);
}

const title = (p: Peer, id: string) => p.blocks.get(id)?.get("title");
const body = (p: Peer, id: string) => (p.blocks.get(id)?.get("body") as Y.Text | undefined)?.toString();
const order = (p: Peer) => p.order.toArray().join(",");

function seed(s: ReturnType<typeof pair>, ids = ["b1", "b2", "b3"]) {
  ids.forEach((id) => addBlock(s.a, id, `t-${id}`, `body-${id}`));
  s.sync();
  s.undoA.clear();
}

section("2-1. 속성 덮어쓰기: A가 title을 바꾼 뒤 B가 다시 바꿈 → A undo");
{
  const s = pair();
  seed(s);
  s.a.doc.transact(() => s.a.blocks.get("b1")!.set("title", "by-A"), LOCAL);
  s.sync();
  s.b.blocks.get("b1")!.set("title", "by-B");
  s.sync();
  s.undoA.undo();
  s.sync();
  check("B의 값이 남음(건너뜀)", title(s.a, "b1") === "by-B" && title(s.b, "b1") === "by-B", `title=${title(s.a, "b1")}`);
}

section("2-2. 대조군: 충돌 없음 → A undo는 원래 값으로");
{
  const s = pair();
  seed(s);
  s.a.doc.transact(() => s.a.blocks.get("b1")!.set("title", "by-A"), LOCAL);
  s.undoA.undo();
  check("원래 값 복원", title(s.a, "b1") === "t-b1", `title=${title(s.a, "b1")}`);
}

section("2-3. 같은 Y.Text: A 입력 후 B 입력 → A undo");
{
  const s = pair();
  seed(s);
  s.a.doc.transact(() => (s.a.blocks.get("b1")!.get("body") as Y.Text).insert(0, "AAA "), LOCAL);
  s.sync();
  (s.b.blocks.get("b1")!.get("body") as Y.Text).insert(0, "BBB ");
  s.sync();
  s.undoA.undo();
  s.sync();
  check("A 글자만 지워짐", body(s.a, "b1") === "BBB body-b1", `body="${body(s.a, "b1")}"`);
}

section("2-4. A가 블록 추가 → B가 그 블록 본문 수정 → A undo");
{
  const s = pair();
  seed(s);
  addBlock(s.a, "b4", "t-b4", "");
  s.sync();
  (s.b.blocks.get("b4")!.get("body") as Y.Text).insert(0, "B wrote this");
  s.sync();
  s.undoA.undo();
  s.sync();
  check(
    "B가 고친 블록은 건너뜀(남아 있음)",
    s.a.blocks.has("b4"),
    `has(b4)=${s.a.blocks.has("b4")}, order=${order(s.a)}`,
  );
}

section("2-5. A가 블록 삭제 + 동시에 B가 그 블록 본문 수정 → A undo");
{
  const s = pair();
  seed(s);
  s.a.doc.transact(() => {
    s.a.blocks.delete("b2");
    s.a.order.delete(s.a.order.toArray().indexOf("b2"), 1);
  }, LOCAL);
  (s.b.blocks.get("b2")!.get("body") as Y.Text).insert(0, "B concurrent ");
  s.sync();
  const afterDelete = s.a.blocks.has("b2");
  s.undoA.undo();
  s.sync();
  check(
    "블록 복원 + B의 동시 수정 보존",
    s.a.blocks.has("b2") && body(s.a, "b2") === "B concurrent body-b2",
    `삭제 직후 has=${afterDelete}, undo 후 body="${body(s.a, "b2")}", order=${order(s.a)}`,
  );
}

section("2-6. 동시 이동: A와 B가 같은 블록을 다른 자리로 옮김 (undo 전)");
{
  const s = pair();
  seed(s);
  move(s.a, "b3", 0);
  s.b.doc.transact(() => {
    s.b.order.delete(2, 1);
    s.b.order.insert(1, ["b3"]);
  });
  s.sync();
  const dup = order(s.a);
  check("순서 배열에 중복 없음", dup.split(",").filter((x) => x === "b3").length === 1, `order=${dup}`);
  s.undoA.undo();
  s.sync();
  check("A undo 후 중복 없음", order(s.a).split(",").filter((x) => x === "b3").length === 1, `order=${order(s.a)}`);
}

section("2-7. 순차 이동: A가 b3를 맨 앞으로 → B가 그 b3를 맨 뒤로 → A undo");
{
  const s = pair();
  seed(s);
  move(s.a, "b3", 0);
  s.sync();
  s.b.doc.transact(() => {
    const from = s.b.order.toArray().indexOf("b3");
    s.b.order.delete(from, 1);
    s.b.order.push(["b3"]);
  });
  s.sync();
  s.undoA.undo();
  s.sync();
  const o = order(s.a).split(",");
  check(
    "B의 이동은 건너뜀(b3 하나만)",
    o.filter((x) => x === "b3").length === 1,
    `order=${o.join(",")}`,
  );
}

section("2-8. 속성 삭제 후 B가 다시 설정 → A undo");
{
  const s = pair();
  seed(s);
  s.a.doc.transact(() => s.a.blocks.get("b1")!.delete("title"), LOCAL);
  s.sync();
  s.b.blocks.get("b1")!.set("title", "by-B");
  s.sync();
  s.undoA.undo();
  s.sync();
  check("B의 값이 남음", title(s.a, "b1") === "by-B", `title=${title(s.a, "b1")}`);
}

section("2-9. 원격 변경은 A의 스택에 쌓이지 않음 (trackedOrigins)");
{
  const s = pair();
  seed(s);
  s.b.blocks.get("b1")!.set("title", "by-B");
  s.sync();
  check("undoStack 비어 있음", s.undoA.undoStack.length === 0, `length=${s.undoA.undoStack.length}`);
}

// ---- 보완안 시험 ----

// 블록(Y.Map) 하위에 다른 clientID가 쓴 항목이 있는지
function touchedByOthers(type: Y.AbstractType<unknown>, me: number): boolean {
  const items: Y.Item[] = [];
  for (let it = type._start; it !== null; it = it.right) items.push(it);
  type._map.forEach((it) => {
    for (let cur: Y.Item | null = it; cur !== null; cur = cur.left) items.push(cur);
  });
  return items.some((it) => {
    if (it.id.client !== me && !it.deleted) return true;
    const content = it.content;
    return content instanceof Y.ContentType && touchedByOthers(content.type, me);
  });
}

// undo는 자식부터 지우므로, 지울 항목이 속한 블록 전체를 기준으로 판단해야 한다
function enclosingBlock(item: Y.Item): Y.AbstractType<unknown> | null {
  let cur: Y.Item | null = item;
  while (cur !== null) {
    const parent = cur.parent as Y.AbstractType<unknown>;
    if (parent._item === null) {
      const isBlocksRoot = parent.doc?.getMap("blocks") === parent;
      return isBlocksRoot && cur.content instanceof Y.ContentType ? cur.content.type : null;
    }
    cur = parent._item;
  }
  return null;
}

function keepUnlessTouched(item: Y.Item, me: number): boolean {
  const block = enclosingBlock(item);
  return block === null || !touchedByOthers(block, me);
}

section("2-10. 보완: deleteFilter — 다른 사람이 손댄 블록은 undo가 지우지 않음 (2-4 재시험)");
{
  let me = 0;
  const s = pair((item) => keepUnlessTouched(item, me));
  me = s.a.doc.clientID;
  seed(s);
  addBlock(s.a, "b4", "t-b4", "");
  s.sync();
  (s.b.blocks.get("b4")!.get("body") as Y.Text).insert(0, "B wrote this");
  s.sync();
  s.undoA.undo();
  s.sync();
  check(
    "블록 데이터는 남음",
    s.a.blocks.has("b4") && body(s.a, "b4") === "B wrote this",
    `has(b4)=${s.a.blocks.has("b4")}, order=${order(s.a)}`,
  );
  check("순서 배열의 id도 남음(화면에 보임)", order(s.a).includes("b4"), `order=${order(s.a)}`);
}

// 대안 구조: 순서를 Y.Array가 아니라 블록 속성 pos(분수 인덱스)로, 삭제는 deleted 플래그로
function addBlockProp(p: Peer, id: string, pos: number, text = "") {
  p.doc.transact(() => {
    const m = new Y.Map<unknown>();
    m.set("pos", pos);
    m.set("deleted", false);
    m.set("body", new Y.Text(text));
    p.blocks.set(id, m);
  }, LOCAL);
}
const visible = (p: Peer) =>
  [...p.blocks.entries()]
    .filter(([, m]) => !m.get("deleted"))
    .sort(([ia, a], [ib, b]) => (a.get("pos") as number) - (b.get("pos") as number) || ia.localeCompare(ib))
    .map(([id]) => id)
    .join(",");

function seedProp(s: ReturnType<typeof pair>) {
  addBlockProp(s.a, "b1", 1, "body-b1");
  addBlockProp(s.a, "b2", 2, "body-b2");
  addBlockProp(s.a, "b3", 3, "body-b3");
  s.sync();
  s.undoA.clear();
}

section("2-11. 대안: 순서 = 블록 속성 pos — 동시 이동");
{
  const s = pair();
  seedProp(s);
  s.a.doc.transact(() => s.a.blocks.get("b3")!.set("pos", 0.5), LOCAL);
  s.b.blocks.get("b3")!.set("pos", 1.5);
  s.sync();
  check("중복 없음, 한쪽 이동만 이김(LWW)", visible(s.a) === visible(s.b) && visible(s.a).split(",").length === 3, `order=${visible(s.a)}`);
}

section("2-12. 대안: 순서 = 블록 속성 pos — A 이동 → B 다시 이동 → A undo");
{
  const s = pair();
  seedProp(s);
  s.a.doc.transact(() => s.a.blocks.get("b3")!.set("pos", 0.5), LOCAL);
  s.sync();
  s.b.blocks.get("b3")!.set("pos", 9);
  s.sync();
  s.undoA.undo();
  s.sync();
  check("B의 이동이 남음(건너뜀), 중복 없음", visible(s.a) === "b1,b2,b3", `order=${visible(s.a)}`);
}

section("2-13. 대안: 소프트 삭제 — A 삭제 + 동시에 B 본문 수정 → A undo (2-5 재시험)");
{
  const s = pair();
  seedProp(s);
  s.a.doc.transact(() => s.a.blocks.get("b2")!.set("deleted", true), LOCAL);
  (s.b.blocks.get("b2")!.get("body") as Y.Text).insert(0, "B concurrent ");
  s.sync();
  s.undoA.undo();
  s.sync();
  check("블록 복원 + B의 동시 수정 보존", visible(s.a) === "b1,b2,b3" && body(s.a, "b2") === "B concurrent body-b2", `body="${body(s.a, "b2")}"`);
}

section("2-14. 대안: 소프트 삭제 — A 추가 → B 본문 수정 → A undo (2-4 재시험, deleteFilter 함께)");
{
  let me = 0;
  const s = pair((item) => keepUnlessTouched(item, me));
  me = s.a.doc.clientID;
  seedProp(s);
  addBlockProp(s.a, "b4", 4, "");
  s.sync();
  (s.b.blocks.get("b4")!.get("body") as Y.Text).insert(0, "B wrote this");
  s.sync();
  s.undoA.undo();
  s.sync();
  check("B가 고친 블록은 남음", visible(s.a).includes("b4") && body(s.a, "b4") === "B wrote this", `order=${visible(s.a)}`);
}
