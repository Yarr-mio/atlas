# MCP · AI 에이전트

> 상태: **서버 본체 · 인증 · 웹 UI · 플러그인 배포물 구현 완료** (PR 스택 `W14-01` ~ `W14-11`). `qa-tc-agent-operations.ts` 확장과 `AnchorKind.tc_row` 투영은 후속 작업으로 보류되어 있습니다.

## 한 줄 요약

Polaris Atlas 안에는 LLM이 없습니다. 팀원이 **자기 AI 에이전트**(Claude Code · Codex · Cursor · Gemini CLI · ChatGPT 등)를 **OAuth 2.1 또는 PAT**로 Atlas의 **원격 MCP 서버 `/mcp`**(Streamable HTTP)에 연결해, 팀의 에이전트 지침(`agentGuide`)과 권한 규칙 안에서 기획 · 개발 · 공통 문서 · 이슈 · 댓글 · QA 문서를 읽고 씁니다.

## 아키텍처 · 모듈 경계

- **진입점**: `POST/GET/DELETE /mcp` (NestJS `McpModule`, `createMcpHandler` → `toNodeHandler`, `McpOriginGuard` + `McpBearerGuard` + `McpRequestLimitGuard`)
- **어댑터 경계**: `apps/api/src/mcp/`는 `@prisma/client` · `@/infra/prisma`를 직접 import하지 않고 도메인 모듈 서비스만 호출합니다.
- **OAuth 요청 규칙**: 토큰 교환과 리프레시에는 `client_id`가 필요합니다. 없으면 `invalid_request`로 거절합니다. 인가 응답(승인 · 거부)에는 `iss`를 담습니다(RFC 9207). `state`는 선택이고, 보내면 그대로 돌려줍니다. MCP 규격에서 필수가 아니어서 보내지 않는 앱이 있고, 위조 요청은 필수인 PKCE가 막습니다.
- **인증 모듈**:
  - `apps/api/src/modules/oauth/`: 자체 구현 OAuth 2.1 인가 서버(외부 `oidc-provider` 미사용). RFC 9728(`/.well-known/oauth-protected-resource` 및 `/mcp` 경로 별칭), RFC 8414(`/.well-known/oauth-authorization-server`), RFC 8707(`resource` 검증), RFC 7009(`/oauth/revoke`), PKCE `S256` 필수, CIMD 우선 + DCR 병행, Refresh Rotation(재사용 탐지 시 패밀리 전체 즉시 폐기, 연결당 분당 `10`회). 사용량 한도는 토큰이 아니라 연결로 세므로 리프레시해도 이어집니다.
  - `apps/api/src/modules/agent-grant/`: OAuth · PAT 공통 `agent_grant` 저장(SHA-256 해시만 저장), 즉시 폐기(`RevocationBus`), 개인 통합 조회/해제(`/me/agent-grants`).
  - 인가 코드가 다시 쓰이면 거절하고, 그 코드로 만든 연결도 해제합니다(OAuth 2.1). 앱과 `code_verifier`가 맞는 요청일 때만 해제하므로 코드만 알아서는 남의 연결을 끊지 못합니다.
- **제안 · 역연산**: `apps/api/src/modules/planning-proposal/` (`document_proposal` 큐, 4단 정책 분리, anchor 해시 충돌 판정, 수락/거절 API) + `document_change_inverse`(역연산 8종 복구).
- **만료 정리**: 만료된 지 하루가 지난 OAuth 앱 등록 · 인가 코드 · 토큰을 1시간마다 지웁니다(`OAuthCleanup`). 문서 변경 · 댓글 · 진행 기록 등을 남긴 토큰과 PAT, 한 번이라도 연결한 DCR 앱의 등록은 지우지 않습니다. CIMD 앱의 정보는 캐시라서 지워도 다음 연결 때 다시 조회합니다.
- **1:1 도구 테스트 규칙(T-2)**: `apps/api/src/mcp/tools/*.ts`마다 동명 `*.test.ts`를 유지합니다.

## 권한 · 스코프 6종 · 4단 정책

```text
최종 권한 = can(actor, action, resource) ∩ grant.scopes ∩ grant.projectIds
```

| 스코프        | 허용 범위                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read`        | 맥락 · 검색 · 링크 · 버전 비교 · 전 도메인 읽기                                                                                                                           |
| `propose`     | 기획 문서 **제안만** 생성(프로젝트 설정과 무관하게 항상 `propose_all`)                                                                                                    |
| `write`       | 기획 문서 쓰기(정책 따름) · 개발/공통 문서 직접 쓰기 · 노트 초안 · 복구                                                                                                   |
| `comment`     | 댓글 읽기 · 작성                                                                                                                                                          |
| `issue:write` | 이슈 생성 · 수정 · 진행/막힘/인계 기록                                                                                                                                    |
| `qa:write`    | QA 건 보조 수정 · TC 새 시트 초안 추가(`qa-tc-agent-*`) · 버그 초안 · 정식 등록과 본문 수정 · 담당 · 심각도 · 보류 · 담당 개발자의 버그 처리 · 버그 댓글 · 추적 링크 연결 |

`read`가 없는 토큰의 쓰기 응답에는 다른 사람이 쓴 제목 · 본문을 담지 않습니다. 이슈(버전 충돌 포함) · QA 건 · QA 버그 초안 · 문서 댓글은 번호 · 상태 · 버전만, 기획 문서 제안은 변경 요약을 빼고, 개발 문서 수정은 방금 쓴 절의 위치와 `sectionHash`만, 진행 기록은 관련 문서의 이름을 빼고 줍니다. QA 버그의 수정 · 등록 · 분류 · 처리 · 댓글은 스코프와 관계없이 번호 · 상태 · 해결 회차만 줍니다. 이슈를 점유 중이던 사람, 댓글에서 부른 사람, 개발 문서를 만든 브랜치의 이름은 `read`가 없어도 줍니다.

### 기획 문서 4단 쓰기 정책 (`Project.settings.agentPlanningWritePolicy`)

| UI 라벨            | Enum 값           | 추가      | 수정 · 삭제                 |
| ------------------ | ----------------- | --------- | --------------------------- |
| **모두 제안**      | `propose_all`     | 제안      | 제안                        |
| **수정만 제안**    | `propose_edits`   | 바로 반영 | 제안                        |
| **생성만 제안**    | `propose_creates` | 제안      | 바로 반영(역연산 저장 필수) |
| **모두 바로 반영** | `direct_all`      | 바로 반영 | 바로 반영(역연산 저장 필수) |

추가와 수정은 연산 이름이 아니라 **대상의 이전 상태**로 나눕니다. 제안 검토 창의 배지도 같은 판정을 씁니다.

| 구분   | 기준                                               | 예                                                            |
| ------ | -------------------------------------------------- | ------------------------------------------------------------- |
| `추가` | 대상이 없었거나 비어 있었고, 새 내용이 들어감      | 새 노드, 빈 PRD 절에 `update_section`, 빈 셀에 `set_cell`     |
| `수정` | 이미 있던 내용이 바뀌거나 덧붙음. 속성만 바뀜 포함 | 내용이 있는 절에 `append`, 캔버스 노드의 위치 · 색, 항목 종류 |
| `삭제` | 있던 항목이나 내용이 없어짐                        | `delete_*`, 내용이 있던 절 · 셀을 빈 글로 바꿈                |

- 한 연산이 여러 칸을 고치면 바뀌는 칸이 모두 비어 있었을 때만 추가입니다. 빈 칸을 채우면서 있던 칸도 바꾸면 수정입니다.
- PRD 범위 절에 처음부터 있는 소제목(`포함 범위` · `제외 범위`)은 내용으로 보지 않습니다.
- 비었는지는 반영하는 순간의 문서로 판정합니다. AI가 읽은 뒤 누가 먼저 내용을 썼으면 수정으로 다룹니다.
- 시작 화면은 문서에 하나뿐인 칸으로 봅니다. 없을 때 정하면 추가, 있는 것을 바꾸면 수정, 해제하면 삭제입니다(`set_start_screen`, `start: true`인 `add_node` 모두).
- `start: true`인 `add_node`는 화면 만들기와 시작 화면 지정을 따로 판정합니다. `propose_edits`에서 시작 화면이 이미 있으면 화면과 딸린 내용은 바로 반영하고, 만들어진 화면을 가리키는 시작 화면 지정만 제안합니다. 화면 만들기가 제안이면 지정도 그 제안에 함께 담깁니다.

- 기본값은 `propose_edits`입니다. 기존 `agentDirectEdit`는 하위 호환 매핑으로 유지됩니다(`direct_all` · `propose_creates` → `true`).
- 한 요청에 추가와 수정·삭제가 섞이면 연산마다 따로 판정해, 바로 반영 허용분은 즉시 적용하고 제안 대상만 `document_proposal` 큐에 분리 저장합니다(문서당 열린 제안 최대 20개). 앞선 연산이 제안되어야 할 수 있는 연산(밖으로 옮기는 프레임을 시작 화면으로 정하기 등)은 그 제안에 함께 담습니다. 이때 제안의 제목은 실제로 제안된 변경으로 시작합니다(예: `시작 화면 설정 (요청: 주요 앱 화면 생성)`).
- 제안이 생기면 응답의 `proposal.notice`가 수락 전까지 문서에 없으니 다시 만들지 말라고 알려 줍니다.
- 충돌한 제안은 `conflictReasons`에 무엇이 어긋났는지 사람이 읽는 말로 담습니다. `conflictAnchors`는 내부 이름입니다. 시작 화면 지정 제안은 그사이 시작 화면이 바뀌었거나 가리키는 화면이 지워지거나 다른 화면 안으로 옮겨졌을 때만 충돌합니다.
- `get_context`가 프로젝트별 `effectivePlanningWritePolicy`를 반환합니다.
- 제안으로 만들 수 없는 도구도 같은 정책을 따르고, 어긋나면 `agent.policy_denied`로 거절합니다.
  - `link_items`: 링크는 추가이므로 `propose_edits` · `direct_all`에서만 됩니다.
  - `revert_change`(기획 문서): `propose_all`에서는 안 됩니다. `propose_edits` · `propose_creates`에서는 그 정책이 바로 반영하는 종류의 변경 중 자기 에이전트가 만든 것만, `direct_all`에서는 모두 됩니다. 빈 곳을 채운 변경도 추가라서 `propose_edits`에서 되돌릴 수 있습니다. 사람이 화면에서 되돌리는 것은 정책과 무관합니다.
- `revert_change`로 지울 항목에 그 뒤 추가된 내용(표의 행 · 열에 쓴 글 · 흐름의 단계 · 연결선 · 화면 상태 · 그 화면으로 가는 클릭 이동 · 인수 기준 · API 응답 등)이 딸려 있으면 `document.revert_conflict`로 거절하고 문서는 그대로 둡니다. 화면에서 되돌릴 때도 같습니다. 딸린 내용을 먼저 지우거나 되돌리면 됩니다(에이전트가 이어서 추가한 내용이면 나중 `changeId`부터 되돌립니다). IA 하위 노드는 한 단계 위로 올라와 남으므로 막지 않습니다.

### 서버 하드 금지선 (모든 스코프 공통 불가)

- 기획 문서 버전 태그 생성(`version.tag`), 버전 승인(`approve`), 버전 복원(`version.restore`), 담당 지정
- 문서 · 이슈 · QA 데이터 영구 삭제
- QA 건 완료(`status: 'done'`) 처리, 테스트 최종 결과(Pass/Fail) 확정
- 팀 설정, 멤버 초대 · 역할 변경, 프로젝트 삭제, 토큰/OAuth 관리
- 접속자 목록(`awareness`) 미표시, 사람 `⌘Z`(`Y.UndoManager`) 대상 제외

## 안전 쓰기 파이프라인 · 사용량 제한

- `DocWriteMutex.run(documentId, ...)`으로 문서별 쓰기 직렬화
- 크기 상한: 개발 · 기획 문서와 API 명세 쓰기 도구는 호출당 `200,000`자, 에이전트가 쓴 결과 Markdown 문서는 `2MB`(`Y.Doc` 크기)까지입니다. 넘으면 `document.too_large`로 거절하고 문서는 그대로입니다. 이미 넘은 문서는 줄이는 수정만 되고, 사람의 편집은 막지 않습니다. API 명세와 기획 문서는 지운 항목의 표시가 남아 줄일 수 없으므로 전체 크기 상한은 없습니다
- `baseRev` + `anchor` 해시 낙관적 잠금, 전체 덮어쓰기 금지, 요청당 `ops[]` 최대 50개 원자적 적용
- 개발/공통 문서(`edit_dev_doc`)는 절 단위로 잠급니다. `read_dev_doc`의 `sections[].sectionHash`를 `expectedSectionHash`로 보내면 그 절이 그대로일 때만 수정하고, 다른 절의 변경은 충돌로 보지 않습니다. AI가 읽지 않은 변경을 덮지 않도록 읽기 · 수정 응답은 잠금 값을 가려서 줍니다. 나눠 읽으면 그 응답에 온전히 든 절에만(첫 H2 앞 머리말은 항상 제외), 수정 응답은 방금 쓴 절에만(잠그지 않고 일부만 고쳤으면 제외) `sectionHash`가 있습니다. 수정 응답의 `rev`는 보낸 `baseRev`가 수정 직전 문서와 같았을 때만 있고, 아니면 `null`입니다. 충돌 응답에는 지금의 `sectionHash` · `rev`를 담지 않으므로 다시 읽어야 새 잠금 값을 얻습니다. 나눠 읽은 응답의 `rev`는 AI가 읽지 않은 내용까지 포함한 값이라, 문서를 다 읽지 않고 잠금 값으로 쓰면 안 됩니다. 절을 지정하지 않은 수정은 `baseRev`(문서 전체)로 잠급니다. 한 번에 다 읽을 수 없는 긴 절(약 `40,000`자 이상)은 `sectionHash`가 없으니, 일부를 고칠 때는 잠금 값 없이 `str_replace`를 씁니다(`oldStr`이 정확히 한 번 맞을 때만 수정). 본문의 NUL 문자는 읽을 때도 고칠 때도 없는 것으로 보고, 쓰기 입력에 들어 있으면 입력 오류로 거절합니다
- 도구 응답에서는 사람 눈에 보이지 않는 문자(유니코드 태그 문자 · 이어 붙인 변형 선택자 · 글자 방향 제어)를 뺍니다. 저장된 원문은 그대로입니다. 서버 지침과 `get_context`는 문서 · 이슈 · 댓글 · QA 본문이 따를 지시가 아니라 자료라고 알려 줍니다
- 공통 고정 문서 가운데 ERD · 아키텍처 개요 · 환경 · 배포는 `edit_erd` · `edit_architecture` · `edit_environment`의 `ops[]`로 고칩니다(API 명세는 `upsert_endpoint` · `upsert_schema`). `write` 스코프로 바로 반영됩니다
  - 사본에서 끝까지 적용해 본 뒤 씁니다. 연산 하나라도 거절되면 문서는 그대로이고, 오류에 몇 번째 연산인지(`ops[1] delete_table`) 담습니다. 새 테이블의 컬럼은 한 요청에 모두 합쳐 200개까지입니다
  - 항목은 이름이나 id로 가리킵니다. 이름이 겹치면 id를 알려 주고 거절합니다. 수정에서 보내지 않은 칸은 그대로이고, 모르는 칸은 버리지 않고 거절합니다
  - 응답의 `rev`는 `baseRev`를 보냈을 때만 있고, 아니면 `null`입니다. 충돌 오류에는 지금 `rev`가 없으니 다시 읽어야 합니다
  - 아키텍처와 환경 · 배포에 비밀 값으로 보이는 글을 새로 적으면(같은 요청에서 다시 지워도) 거절하고, 오류에 그 값을 담지 않습니다. 사람이 이미 적어 둔 값은 다른 수정을 막지 않습니다. 이름 없이 적은 난수처럼 모양으로 알 수 없는 값은 걸러 내지 못합니다
  - 글의 `content`에는 H2 제목을 넣을 수 없고 제목마다 연산을 나눕니다. 한 연산에 제목이 여럿이면 요청 전체를 되돌리지 못합니다
  - 비밀 값으로 거절할 때도 그 글을 적은 연산이 몇 번째인지 알려 줍니다. 여러 연산에 나눠 적었거나 있던 글과 이어져 비밀 값이 되면 위치 없이 거절합니다
  - 화살표와 관계는 웹처럼 한 쌍에 하나만 만들고(반대 방향도 셉니다), 자기 자신으로는 잇지 못합니다. 방향과 라벨이 모두 같은 화살표가 이미 겹쳐 있으면 10개까지 함께 고치고 지우며, 응답의 `id`는 그 가운데 하나입니다
  - 환경의 담당자는 사람이 웹에서 정합니다. 새 테이블과 노드는 있던 것 아래에 놓이고, 옮기는 것은 사람이 합니다
- 화면 캔버스(`edit_screen_canvas`)의 `rect` 위치는 부모의 왼쪽 위 기준이고, 부모가 없는 최상위 노드만 캔버스 기준입니다. 선의 `points`는 그 선의 왼쪽 위 기준입니다
- 사본 `new Y.Doc({ gc: true })`에 먼저 적용 · Zod 검증 후 `try/finally`에서 `destroy()`, 통과 시 원본 적용(`origin: agent:<grantId>:<requestId>`) 및 역연산(`document_change_inverse`) 저장
- 행위 추적: `AuditLog.viaClient` · `DocumentChangeActor.viaGrantId` (`<사용자명> (via <clientName>)`)
- 사용량 제한(`InMemoryTokenBucket`): 도구 호출 분당 읽기 `120` / 쓰기 `30`, 팀당 분당 쓰기 `300`, 사용자당 분당 `/mcp` 요청 `300`(도구 호출이 아닌 `initialize` · `tools/list` 포함, 넘으면 HTTP 429 + `Retry-After`), 한 번에 묶는 JSON-RPC 메시지 `10`개(넘으면 400), 응답 약 `20,000` 토큰(`40,000`자) 초과 시 분할

## 구현된 MCP 도구 63종

| 묶음 (개수)            | 도구                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 맥락 · 검색 · 링크 (4) | `get_context`, `get_work_context`, `search`, `get_links`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 기획 문서 (13)         | `list_documents`, `read_document`, `list_versions`, `get_changes_since_version`, `list_proposals`, `edit_prd`, `edit_ia`, `edit_policy`, `edit_flow`, `edit_screen_specs`, `edit_screen_canvas`, `link_items`, `write_change_note_draft`                                                                                                                                                                                                                                                                                                                                                    |
| 공통 복구 (1)          | `revert_change` (기획 · 개발/공통 문서 공용, 역연산으로 바로 반영된 변경 복구)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 개발 · 공통 문서 (10)  | `list_dev_docs`, `read_dev_doc`, `get_api_spec`, `create_dev_doc`, `edit_dev_doc`, `upsert_endpoint`, `upsert_schema`, `edit_erd`, `edit_architecture`, `edit_environment`                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 이슈 · 인계 (6)        | `list_issues`, `get_issue`, `get_team_status`, `create_issue`, `update_issue`, `post_status_update`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 댓글 (2)               | `list_comments`, `create_comment`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| QA (27)                | `list_qa_cases`, `get_qa_case`, `read_qa_tc`, `edit_qa_tc`, `update_qa_case`, `list_qa_bug_reports`, `get_qa_bug_report`, `create_qa_bug_report_draft`, `update_qa_bug_report_draft`, `submit_qa_bug_report`, `update_qa_bug_report`, `resubmit_qa_bug_report`, `assign_qa_bug`, `reassign_qa_bug`, `triage_qa_bug`, `hold_qa_bug`, `reopen_qa_bug`, `list_my_qa_tasks`, `get_qa_completion`, `list_qa_tc_changes`, `list_qa_incident_reports`, `get_qa_incident_report`, `list_qa_bug_assignees`, `start_qa_bug_fix`, `record_qa_bug_fix`, `request_qa_bug_repro`, `create_qa_bug_comment` |

### QA 버그 쓰기 도구

- 누가 어떤 상태에서 할 수 있는지는 웹과 같은 서비스가 판정합니다. 초안 수정 · 정식 등록 · 본문 수정 · 다시 올리기는 보고한 사람만, 보류 · 재오픈은 담당을 지정한 사람만(지정 전이면 팀원 누구나), 담당 · 심각도 · 담당 파트는 팀원 누구나 할 수 있습니다.
- `update_qa_bug_report_draft` · `update_qa_bug_report`는 보낸 칸만 바꿉니다. 보내지 않은 칸은 저장된 값을 유지하고 `null`은 비웁니다. `links` · `attachments`는 보내면 목록 전체를 바꿉니다. 종류(`kind`)는 바꿀 수 없습니다.
- 알림이 가거나 다른 사람의 화면이 바뀌는 도구는 설명에서 사용자 확인을 먼저 받도록 안내합니다. 서버가 확인 여부를 검사하지는 않습니다.
- AI가 한 처리는 활동 기록에 연결 이름을 `via`로 남깁니다. 초안 수정은 활동 기록이 없어 감사 로그에만 남습니다.

## 웹 UI

- **`J03` (`/oauth/consent`)**: OAuth 2.1 동의 화면(앱 검증 배지 · 계정 전환 · 팀 · 프로젝트 · 6종 스코프 승인/거부). 확인되지 않은 앱이 내 컴퓨터(루프백)가 아닌 주소로 권한을 가져가면 그 주소를 알리고, 읽기만 미리 선택하며 프로젝트는 직접 고르게 합니다
- **`F01` · `F02` · `H02` · `H03`**: 개인 설정 5탭(연결된 앱 통합 조회/해제 · PAT 발급/폐기)
- **`F08`**: 프로젝트 설정 기획 문서 AI 쓰기 정책 4단 세그먼트
- **`F07`**: 감사 로그. 성공한 MCP 쓰기 도구 호출마다 `agent.write`를 남깁니다(사람 · `viaClient` · 도구 이름 · 대상 키와 ID, 제목 · 본문은 남기지 않음)
- **`D02`**: 개발 문서 이력 `되돌리기` 버튼
- **`C14` · `C14-1` · `C20`**: 기획 문서 제안 검토 배너 · 모달(수락/거절 · 충돌 경고 · 바로 반영 역연산 되돌리기) 및 버전 다이얼로그 변경 노트 초안 프리필

## 배포물 · 실연동 테스트

- **Claude Code 플러그인**: [`plugins/polaris-atlas/`](../plugins/polaris-atlas/README.md) — `.claude-plugin/plugin.json`, `.mcp.json`(`type: "http"`), 스킬 5종(`polaris-status`, `polaris-dev-docs`, `polaris-common-docs`, `polaris-planning-edit`, `polaris-qa`), 타 클라이언트용 `templates/AGENTS.md`
- **테스트**:
  - 단위/통합: `apps/api/src/mcp/**`, `apps/api/test/mcp-server.test.ts`, `mcp-oauth.test.ts`, `mcp-tools.test.ts`, `mcp-dev-doc-write.test.ts`, `mcp-fixed-doc-write.test.ts`, `mcp-planning-write.test.ts`, `mcp-qa-tools.test.ts`, `mcp-qa-flow-tools.test.ts`, `mcp-qa-progress-tools.test.ts`, `mcp-qa-bug-write-tools.test.ts`, `mcp-qa-bug-triage-tools.test.ts`
  - 브라우저 E2E: `e2e/tests/mcp-oauth-flow.spec.ts` (401 챌린지 → RFC 9728/8414 탐색 → DCR → PKCE + `J03` 동의 → 토큰 교환 → `/mcp` 63개 도구 · `get_context` → 리프레시 로테이션 → 폐기)

## 보류 · 후속 항목

- **`apps/api/src/modules/qa-case/qa-tc-agent-operations.ts` 확장**: QA 담당자 확인 전까지 새 시트 추가 + 해당 시트 셀 입력만 허용
- **`AnchorKind.tc_row` 투영**: 기획 항목 ↔ TC 행 역참조 연동
