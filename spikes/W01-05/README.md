# W01-05 스파이크: 협업 (Hocuspocus 서버 측 적용 · 사본 검증, UndoManager 충돌 건너뛰기)

머지하지 않는 확인용 코드. 워크스페이스 밖의 자체 패키지다.

```bash
cd spikes/W01-05
pnpm install --ignore-workspace
pnpm all          # 또는 node 01-direct-connection.ts 등 하나씩 (Node 24, .ts 직접 실행)
```

버전: `@hocuspocus/server` · `@hocuspocus/provider` 4.9.0 (4.10.0은 공개 7일 미만이라 제외), `yjs` 13.6.33, `y-protocols` 1.0.6, `lib0` 0.2.120.
실행 결과 전문은 [`output.txt`](./output.txt). `[OK]`는 바라는 동작이 확인됨, `[NG]`는 그대로는 안 됨(설계 보완 필요)을 뜻한다.

## 확인 항목별 결과

### 1. Hocuspocus 서버 측 Y.Doc 적용 API와 저장 훅 (`01-direct-connection.ts`)

- 된 것
  - `openDirectConnection(name, context)` → `transact(fn)`으로 서버가 쓰면 연결된 클라이언트 모두에 도착 (transact 0.7ms, 클라이언트 도착 ~7ms).
  - 열려 있지 않은 문서도 `onLoadDocument` → 쓰기 → `disconnect()` 시 즉시 `onStoreDocument` → 메모리에서 내려감.
  - `transact` 10번은 `debounce`로 저장 1번에 묶인다.
  - 4.x의 `DirectConnection.transact`는 origin을 `{ source: "local", context }`로 고정한다. 설계의 `agent:<tokenId>` origin이 필요하면 `dc.document.transact(fn, "agent:<tokenId>")`로 직접 써도 브로드캐스트 · `onChange` · 저장 훅이 모두 동작한다(직접 연결은 문서를 메모리에 붙잡는 용도로 유지).
  - 서버에 `trackedOrigins: ["agent:<tokenId>"]` UndoManager를 두면 "에이전트 마지막 수정 되돌리기"가 클라이언트에 반영된다.
- 주의(버전 차이)
  - `onStoreDocument` 페이로드에는 `lastContext` · `lastTransactionOrigin`만 있다. 저장 구간의 작성자 목록은 직접 모아야 한다(→ 3).
  - 4.x는 브로드캐스트를 이벤트 루프 한 턴 단위로 묶는다(`flushDelay` 기본 0). 이 덕분에 4-4의 서버 보정이 다른 클라이언트에 잘못된 값을 보이지 않는다.

### 2. `Y.Map` + 순서 `Y.Array` 구조에서 UndoManager 충돌 건너뛰기 (`02-undo-skip.ts`)

| 시나리오 | 결과 |
|---|---|
| 2-1 내가 바꾼 속성을 남이 다시 바꿈 → undo | OK, 남의 값 유지(건너뜀) |
| 2-3 같은 Y.Text에 각자 입력 → undo | OK, 내 글자만 지움 |
| 2-8 내가 지운 속성을 남이 다시 설정 → undo | OK, 남의 값 유지 |
| 2-9 원격 변경은 내 스택에 안 쌓임 (`trackedOrigins`) | OK |
| 2-4 내가 추가한 블록을 남이 수정 → undo | **NG**, 블록째 지워져 남의 입력도 사라짐 |
| 2-5 내가 블록 삭제 + 동시에 남이 그 블록 수정 → undo | **NG**, 블록은 돌아오지만 남의 동시 수정은 영구 손실 |
| 2-6 같은 블록을 동시에 이동(Y.Array 삭제+삽입) | **NG**, undo 전부터 `b3,b1,b3,b2` 중복 |
| 2-7 내가 이동 → 남이 다시 이동 → undo | **NG**, 지워진 원래 항목이 되살아나 `b1,b2,b3,b3` 중복 |

보완안 시험:

| 보완 | 결과 |
|---|---|
| 2-10 `deleteFilter`: 지울 항목이 속한 블록에 남이 쓴 항목이 있으면 지우지 않음 | 블록 데이터는 남지만 순서 Y.Array의 id는 지워져 화면에서 사라짐 |
| 2-11 순서를 블록 속성 `pos`(분수 인덱스)로 — 동시 이동 | OK, 중복 없이 한쪽만 이김 |
| 2-12 `pos` — 내가 이동 → 남이 다시 이동 → undo | OK, 남의 이동 유지(Map 속성이라 건너뜀) |
| 2-13 소프트 삭제(`deleted` 플래그) — 삭제 + 동시 수정 → undo | OK, 복원 + 동시 수정 보존 |
| 2-14 `pos` + 소프트 삭제 + `deleteFilter` — 추가 → 남이 수정 → undo | OK, 남이 고친 블록 유지 |

`deleteFilter`는 자식부터 지우기 때문에 항목 하나가 아니라 "그 항목이 속한 블록" 기준으로 판단해야 한다(첫 시도는 자식 Y.Text가 먼저 지워져 실패).

### 3. 업데이트를 보낸 사용자를 저장 시점까지 모으기 — L2 (`03-update-authors.ts`)

- 된 것
  - `onAuthenticate`가 돌려준 context가 `onChange`의 `context`로 온다. 직접 연결은 `openDirectConnection`에 넘긴 context가 온다. 문서별 `Set`에 모아 `onStoreDocument` 시작 시 꺼내고 비우면 저장 1번에 사람 2 + 에이전트 1이 모두 잡힌다.
  - anchor 단위: `afterLoadDocument`에서 `document.on("afterTransaction")`을 걸고 `tr.origin`(연결이면 `{source:"connection", connection}`) + `tr.changed`를 블록 id까지 거슬러 올라가면 `{"FR-01":["kim"], "FR-02":["agent","kang"]}`처럼 블록별 작성자를 얻는다. 설계의 "anchor 단위 비교 + 사용자 목록"에 바로 쓸 수 있다.
  - 저장이 느려도(150ms) 시작 시 꺼내 비우면 그 사이 수정은 다음 저장으로 정확히 넘어간다.
- 주의
  - `onStoreDocument`가 throw하면 Hocuspocus는 로그만 남기고 **재시도하지 않는다**(문서는 메모리에 남음). 꺼낸 작성자 목록을 되돌려 놓아야 다음 저장에 포함되고, 다음 변경이 없으면 저장되지 않으므로 자체 재시도가 필요하다.

### 4. 저장 시 검증 실패를 클라이언트에 알리는 경로 (`04-validation-reject.ts`)

| 경로 | 결과 |
|---|---|
| 4-1 `onStoreDocument`에서 검증 실패 → `document.broadcastStateless` | 알림은 도착(~100ms, debounce 포함). 하지만 잘못된 값은 이미 모든 클라이언트에 퍼진 뒤이고 문서는 그 상태로 남는다 |
| 4-2 `beforeHandleMessage`에서 메시지를 디코드해 사본에 적용·검증 후 throw | 서버·다른 사람에겐 적용 안 됨. 하지만 보낸 쪽은 그 문서 연결만 닫히고(소켓은 유지) **자동 재참여가 없어** 이후 정상 수정도 전달되지 않는다. 로컬에 잘못된 값이 남아 갈라진다 |
| 4-3 `readOnly` 연결의 쓰기 | 서버가 조용히 버림. 보낸 쪽 `unsyncedChanges=1`로 남아 갈라진다 |
| 4-4 `onChange`에서 검증 → 서버가 보정 트랜잭션 적용 + 보낸 연결에만 `sendStateless` | OK. 모두 마지막 정상 값으로 수렴(~6ms), 다른 사람은 잘못된 값을 한 번도 보지 않음, 저장 값은 항상 정상 |

결론: CRDT에서는 "거부"가 아니라 **서버 보정 트랜잭션 + stateless 알림**이 맞다. 저장 훅은 마지막 안전망(저장 거부 + 알림)으로만 둔다.

### 5. `openDirectConnection` + 사본 검증 후 차이만 적용 — MCP 쓰기 경로 (`05-copy-validate-diff.ts`)

- 된 것
  - 라이브 문서 → 사본(`encodeStateAsUpdate` → 새 Y.Doc) → 연산 → 검증 → 통과 시 `dc.transact(doc => Y.applyUpdate(doc, 차이))`. 실패 연산은 라이브 문서에 닿지 않고 `onChange`도 없다. origin은 직접 연결 context.
  - 비용: 블록 2000개(본문 200자, 1000개 삭제) 261KB 문서에서 사본 8–13ms, 블록 Map `toJSON` 1–2ms.
- 주의
  - 차이를 `encodeStateAsUpdate(사본, 라이브 상태 벡터)`로 만들면 **삭제 집합 전체**가 들어가 4990B. 사본의 `update` 이벤트로 캡처해 `mergeUpdates`하면 25B. 캡처 방식을 쓴다.
  - 사본마다 clientID가 새로 생겨 연산 200번이면 상태 벡터가 1186B로 커진다(고정 시 8B). 고정하려면 **사본에 상태를 적용한 뒤에** clientID를 정해야 한다(먼저 정하면 Yjs가 "다른 클라이언트가 쓰는 id"로 보고 바꿔 버림).
  - 고정 clientID 사본 두 개가 동시에 있으면 같은 (client, clock)을 써서 **두 번째 쓰기가 조용히 사라진다**.
  - 사본 생성과 적용 사이에 `await`가 있으면 그 사이 사람 수정과 합쳐져 사본 기준으로는 통과한 규칙(블록 5개 상한)이 라이브에서 깨진다(블록 6개).
  - 따라서: 권한 확인 등 비동기 작업은 사본을 만들기 전에 끝내고, **사본 생성 → 연산 → 검증 → 적용을 await 없이 동기로** 한 번에 한다. 그러면 문서별 고정 clientID도 안전하고, 사람 편집과 합쳐진 뒤의 규칙 위반은 4-4의 서버 보정이 잡는다.

## 이번 스파이크 범위 밖

에이전트 인터페이스 설계의 나머지 스파이크 항목(TS MCP SDK 2026-07-28 지원 · 이전 버전 호환, 플러그인 HTTP 서버 OAuth · `oidc-provider` CIMD, anchor 단위 낙관적 잠금)은 이슈 #5 범위가 아니라 다루지 않았다.
