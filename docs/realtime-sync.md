# 실시간 동기화 · 데이터 원본

Atlas의 데이터는 **두 갈래**로 실시간 반영된다. 문서 **내용**은 Yjs가 맞추고, 목록 · 설정 · 권한 같은 **서버 데이터**는 SSE 무효화 신호를 받아 다시 불러온다. 새 기능을 만들 때 가장 먼저 정할 것은 "이 데이터의 원본이 어디인가"다.

## 1. 데이터는 한 곳에만 속한다 (상태 경계)

| 데이터                                               | 원본                         | 프론트에서 다루는 법                                      |
| ---------------------------------------------------- | ---------------------------- | --------------------------------------------------------- |
| 서버 데이터(목록 · 설정 · 멤버 · 이슈 등)            | PostgreSQL                   | TanStack Query. 바뀌면 SSE 신호로 무효화                  |
| 문서 내용(PRD 행 · IA 항목 · 정책 셀 · 흐름 단계 등) | Y.Doc(DB에 바이트로 저장)    | `packages/doc-model`의 **선택 함수로 읽고 명령으로 쓴다** |
| 화면 위치(어느 문서 · 탭 · 선택)                     | URL                          | TanStack Router 검색 파라미터                             |
| 편집 중인 임시 값                                    | 편집기 엔진 스토어           | 편집기 안                                                 |
| 나머지 UI 상태                                       | React state · 기능별 Zustand | —                                                         |

같은 값을 두 곳에 복사해 두지 않는다. 예: 문서 제목을 Query 캐시와 Y.Doc 양쪽에서 고치지 않는다.

## 2. 문서 내용: Yjs + Hocuspocus

```
편집기 ──doc-model 명령──▶ Y.Doc(브라우저) ──WebSocket──▶ Hocuspocus(API 프로세스)
   ▲                                                         │ onStoreDocument(디바운스)
   └──── 다른 사람의 변경이 Yjs로 합쳐져 들어옴 ◀──────────────┤
                                                             ▼
                          한 트랜잭션: Y.Doc 저장 → Zod 검증 → 투영 테이블 갱신 → 변경 이력
```

- **문서 1개 = Y.Doc 1개**다. 연결(`onAuthenticate`) 때 `can()`으로 권한을 확인한다. 멤버 제거 · 역할 변경 · 세션 끊기 · 로그아웃이 일어나면 서버가 그 연결을 바로 닫는다(SSE도 같다, [permissions.md](permissions.md) 2절 표).
- **쓰기는 `packages/doc-model` 명령으로만** 한다. 컴포넌트 · 훅에서 `Y.Map.set` · `Y.Array.insert`를 직접 부르면 ESLint가 막는다. 새 편집 동작이 필요하면 명령을 먼저 추가하고 단위 테스트를 붙인다.
- 블록 순서는 분수 인덱스 `pos`, 삭제는 소프트 삭제다. 배열 위치로 순서를 정하지 않는다. 동시에 넣고 지워도 깨지지 않게 하려는 것이다.
- **저장 시 검증**: 서버가 Zod로 검증하다 실패하면 그 문서는 저장하지 않고, 접속자에게 거절 신호(stateless)를 보낸다. 서버만 고칠 수 있는 값은 서버 보정 트랜잭션으로 맞춘다.
- **투영(projection)**: 검색 · 링크 · 목록 · 재검토 판정처럼 DB에서 조회해야 하는 값은 저장할 때 Y.Doc에서 뽑아 테이블에 쓴다. 투영은 문서에서 계산되는 값이므로 직접 고치지 않는다.
- **anchor**: 문서 안 항목(행 · 노드 · 단계)마다 바뀌지 않는 ID가 있다. 문서 사이 링크 · MCP 연산 · 담당 지정이 모두 anchor를 가리킨다. 링크는 **출발점 문서가 가진다**.

## 3. 실행 취소 · 이력

| 층  | 무엇                              | 범위                                                          |
| --- | --------------------------------- | ------------------------------------------------------------- |
| L1  | `Y.UndoManager`(`shared/undo`)    | **내 변경만** ⌘Z. 다른 사람 · 에이전트 변경은 되돌리지 않는다 |
| L2  | 서버 변경 이력(`document_change`) | 개발 문서                                                     |
| L3  | 버전 태그(semver)                 | 기획 문서. 자동 저장은 버전을 만들지 않는다                   |

## 4. 서버 데이터: SSE 무효화

```
service가 DB 트랜잭션 커밋 → RealtimeBus.publish(workspaceId, change)
   → SSE /workspaces/:ws/events → 브라우저 shared/realtime가 해당 Query 키 무효화 → 다시 불러옴
```

- 이벤트는 **무엇이 바뀌었나**(`entity` · `op` · `id`)만 보낸다. 데이터 자체를 보내지 않고, 받는 쪽이 다시 불러온다.
- `publish`는 **커밋 뒤에** 부른다. 롤백된 변경을 알리지 않기 위해서다.
- 새 엔티티를 만들면 `packages/schema`의 `SseEntity`에 추가하고 `infra/realtime/changes.ts`에 생성 함수를 둔다. 받는 쪽 무효화 규칙은 `shared/realtime/invalidation.ts`에 둔다.
- `RealtimeBus`는 **프로세스 메모리**다. 서버가 2대가 되면 Redis pub/sub로 바꿔야 한다. 인프라 담당 확인 사항이다.

## 5. 접속자 표시 (presence)

Yjs awareness로 커서 · 선택 · 접속자 아바타를 보낸다(`shared/collab`). 에이전트는 접속자 목록에 보이지 않는다.

## 6. 자주 밟은 함정

- **React StrictMode 이중 마운트**: 개발 모드에서 effect · ref 콜백이 두 번 돈다. ProseMirror · CodeMirror를 ref 콜백에서 만들면 첫 인스턴스의 blur가 편집을 닫을 수 있다(정책 셀 편집기에서 실제로 났던 버그). 편집기 테스트는 StrictMode + 실제 Hocuspocus 연결 조건으로 돌린다(`editors/*/testing`).
- **포커스 · 한글 IME**: 키 입력으로 새 입력칸을 여는 기능은 한글 조합 첫 음절이 끊길 수 있다(#126). 자동 테스트로 재현이 어려우니 사람이 Mac 한글 입력기로 확인한다.
- **협업 테스트**: 두 사람 동작은 `editors/*/testing`의 협업 페이지(실제 provider · awareness · 공유 ⌘Z)로 확인한다. 가짜 provider로만 테스트하면 실제 연결에서만 나는 문제를 놓친다.
- 로컬 개발 서버 콘솔에 보이는 `WebSocket is closed before the connection is established` 경고는 StrictMode 이중 연결 때문이며 정상이다.
