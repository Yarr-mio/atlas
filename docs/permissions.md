# 권한 · 테넌트 격리

## 1. 모델은 단순하다

- **Workspace(팀) > Project > 문서**(종류별 독립 문서: PRD · IA · 정책 정의표 · 사용자 흐름 · 화면 설계 · 개발 문서 · 이슈 …).
- 권한을 정하는 것은 **팀 구성원인가 + 팀 역할(owner · admin · member)** 뿐이다.
- 팀원은 그 팀의 **모든 문서를 보고 편집**한다. 문서별 공유 · 공개 링크 · 프로젝트별 역할은 **없다**. 새 기능에 "이 사람만 볼 수 있다" 같은 규칙을 넣고 싶으면 먼저 설계를 바꿔야 한다.
- 팀원이 아니거나 없는 리소스는 **같은 404**로 응답한다. 존재 여부를 흘리지 않으려는 것이다.

## 2. 판정은 `can()` 하나

`packages/policy`의 `can(actor, action, resource)` 하나를 REST · Hocuspocus · (나중에) MCP가 **함께** 쓴다.

```
packages/policy/src/actions.ts   역할 → 허용 액션 목록
  member: project.create · project.manage · document.edit · document.trash · document.restore
  admin:  member + trash.purge · member.invite · member.role · workspace.settings · audit.read
  owner:  admin + workspace.delete · workspace.transfer
```

- **새 기능에 권한이 필요하면 `ACTIONS`에 액션을 추가하고 역할에 배정**한다(예: QA라면 `qa.*`). 서비스에서 `role === 'admin'`처럼 역할을 직접 비교하지 않는다.
- **권한 확인은 서비스 층 한 곳**에서 한다. 컨트롤러는 세션(`SessionGuard`)의 `userId`와 URL의 팀 주소만 넘기고, 서비스가 `WorkspaceAccess.actorFor(slug, userId)`(멤버십) 또는 `authorize(slug, userId, action)`(멤버십 + `can()`)로 actor를 얻는다. MCP · 협업 · SSE 어댑터도 같은 서비스를 부르므로 입구마다 판정이 같다.
- 실시간 문서: `DocumentAccessService`가 연결할 때 판정한다. 편집 권한이 없으면 읽기 전용으로 연결된다.
- 프론트는 서버가 내려 준 actor · 역할로 버튼을 숨기거나 끈다. 이것은 **보여 주기용**이고, 막는 것은 항상 서버다.

### 권한이 사라지면 열린 연결을 닫는다

서비스가 쓰기를 커밋한 뒤 `infra/realtime`의 `RevocationBus`로 알리면, 협업(`collab/collab-revocations.ts`) · SSE(`events/event-connection.ts`)가 해당 연결만 닫는다. 다시 연결하면 연결할 때의 판정에서 거절된다.

| 일어난 일                                      | 닫히는 연결                                           | 다시 연결하면  |
| ---------------------------------------------- | ----------------------------------------------------- | -------------- |
| 멤버 내보내기                                  | 그 사람의 **그 팀** 협업 · SSE 연결(다른 팀은 그대로) | 404            |
| 팀 역할 변경                                   | 그 사람의 **그 팀** 협업 · SSE 연결                   | 새 역할로 연결 |
| 기기 하나 로그아웃(`DELETE /me/sessions/:id`)  | 그 **세션**으로 연 모든 팀의 협업 · SSE 연결          | 401            |
| 다른 모든 기기 로그아웃(`DELETE /me/sessions`) | 지금 세션을 뺀 그 사람의 모든 연결                    | 401            |
| 로그아웃(`POST /auth/logout`)                  | 그 **세션**으로 연 모든 팀의 협업 · SSE 연결          | 401            |

### 파일(자산) 엔드포인트

| 엔드포인트                                     | 권한            |
| ---------------------------------------------- | --------------- |
| `POST .../assets` 업로드 주소                  | `document.edit` |
| `POST .../assets/:id/complete` 업로드 완료     | `document.edit` |
| `POST .../assets/copy` 다른 프로젝트 파일 복사 | `document.edit` |
| `GET .../assets/:id` 내려받기 주소             | 팀 멤버십만     |

## 3. 테넌트 격리 (데이터가 팀 밖으로 새지 않게)

- 모든 테넌트 테이블은 `workspace_id`를 갖고, 참조는 `(workspace_id, id)` **복합 외래키**로 건다. 다른 팀의 행을 가리키는 연결은 DB가 거부한다.
- 서비스는 `this.db.tenant(actor.workspaceId)`로 **팀 범위가 고정된 Prisma 클라이언트**를 쓴다(`infra/prisma/tenant-client.ts`). 이 클라이언트는 읽기 · 쓰기에 `workspace_id` 조건을 자동으로 붙인다.
- **새 테넌트 테이블을 만들면** `infra/prisma/tenant-scope.ts`의 `TENANT_SCALARS`에 추가한다. 빠뜨리면 범위 고정이 적용되지 않는다.
- 원시 SQL은 `src/infra`에서만 쓰고, 쓸 때는 `workspace_id` 조건을 직접 넣는다.
- **`db.global`은 테넌트 범위 가드를 지나지 않는다.** 그래서 허용 목록으로만 쓴다. 목록 밖 파일에서 쓰면 `pnpm check:repo`(`scripts/repo-rules/global-db.ts`)가 실패한다.
  - 팀 테이블을 건너는 읽기 · 쓰기는 `Database`(`infra/prisma/database.ts`)의 이름 있는 함수로만 한다.

    | 함수                                               | 하는 일                          | 팀 범위를 못 쓰는 이유    |
    | -------------------------------------------------- | -------------------------------- | ------------------------- |
    | `membership(slug, userId)`                         | 팀 주소 + 사용자 → 멤버십        | actor를 정하기 전이다     |
    | `memberships(userId)`                              | 내 팀 목록                       | 여러 팀을 건넌다          |
    | `createWorkspaceWithOwner(team, userId)`           | 새 팀 + owner 멤버십을 한 쓰기로 | 팀 id가 아직 없다         |
    | `inviteWorkspace(tokenHash)`                       | 초대 토큰 → 팀 id                | 토큰만으로는 팀을 모른다  |
    | `agentGrantWorkspace(tokenHash)`                   | 에이전트 토큰 해시 → 팀 id       | 토큰만으로는 팀을 모른다  |
    | `agentGrantWorkspaceByRefresh(refreshHash)`        | 리프레시 토큰 해시 → 팀 id       | 토큰만으로는 팀을 모른다  |
    | `oauthAuthCodeWorkspace(codeHash)`                 | OAuth 인가 코드 해시 → 팀 id     | 코드만으로는 팀을 모른다  |
    | `deleteExpiredOAuthCodes(before)`                  | 만료된 인가 코드 정리            | 여러 팀을 건넌다          |
    | `deleteExpiredOAuthGrants(before)`                 | 만료된 OAuth 토큰 정리           | 여러 팀을 건넌다          |
    | `myAgentGrants(userId)`                            | 내 에이전트 자격 목록            | 여러 팀을 건넌다          |
    | `myAgentGrantWorkspace(userId, grantId)`           | 내 에이전트 자격 → 팀 id         | 여러 팀을 건넌다          |
    | `documentWorkspace(documentId)`                    | 문서 id → 팀 id(문서 연결 인증)  | actor를 정하기 전이다     |
    | `qaIncidentWorkspace(incidentId)`                  | 장애 리포트 id → 팀 id           | actor를 정하기 전이다     |
    | `githubConnectWorkspace(stateHash)`                | GitHub 연결 state 해시 → 팀 id   | state만으로는 팀을 모른다 |
    | `workspacesWithGitHubInstallation(installationId)` | 웹훅을 반영할 팀                 | 여러 팀을 건넌다          |
    | `workspacesWithTrashBefore(before)`                | 30일 휴지통 정리 대상 팀         | 여러 팀을 건넌다          |
    | `workspacesWithInboxResolvedBefore(before)`        | 90일 받은함 정리 대상 팀         | 여러 팀을 건넌다          |
    | `workspacesWithPendingInboxMail(maxAttempts)`      | 받은함 메일 예약 발송 대상 팀    | 여러 팀을 건넌다          |

  - 전역 테이블 · 팀 행 자체만 다루는 파일은 `db.global`을 직접 써도 된다. 이 파일들에서 팀 테이블 관계(`members` · `memberships` · `invites` …)를 읽거나 쓰지 않는다. 필요하면 위 표에 함수를 더한다.

    | 파일                                             | 다루는 것                                 |
    | ------------------------------------------------ | ----------------------------------------- |
    | `modules/auth/session.service.ts`                | session                                   |
    | `modules/auth/login.service.ts`                  | user · auth_identity                      |
    | `modules/auth/email-login.service.ts`            | email_login_code                          |
    | `modules/account/account.service.ts`             | user · auth_identity                      |
    | `modules/workspace/workspace.service.ts`         | 팀 행: 주소 중복 확인 · 이름 바꾸기       |
    | `modules/workspace/agent-guide.service.ts`       | 팀 행: 에이전트 지침 칸 · 고친 사람 이름  |
    | `modules/workspace/invite-acceptance.service.ts` | 초대 미리보기: 팀 이름 · 초대한 사람 이름 |
    | `modules/workspace/email-invites.service.ts`     | 초대 메일: 초대한 사람 이름               |
    | `modules/oauth/oauth-client.service.ts`          | oauth_client                              |
- soft delete는 정해진 몇 개 테이블만 쓴다(휴지통 대상). 나머지는 실제 삭제다.

## 4. 에이전트(MCP) 권한 (구현 예정)

```
에이전트가 할 수 있는 일 = 그 사람의 역할로 되는 일(can()) ∩ 토큰 범위(scopes) ∩ 토큰 프로젝트
```

에이전트는 사람보다 권한이 많을 수 없다. 사람이 팀에서 빠지면 그 사람의 토큰도 무효다. 자세한 것은 [mcp.md](mcp.md).

## 5. 보안 규칙

- 비밀 값(`.env`, 키, 토큰)은 커밋 · 로그 · PR · 이슈에 남기지 않는다. 레포에는 `apps/api/.env.example`에 **키 이름만** 둔다. `gitleaks`가 CI에서 검사한다.
- 토큰 · 초대 링크는 해시나 암호화로 저장한다(초대 링크는 `INVITE_LINK_KEY`로 AES-256-GCM).
- 인증 · 토큰 · 암호화 · 권한을 바꾸는 PR은 방식이 맞는지 리뷰어(사람)의 확인을 받고 머지한다.
