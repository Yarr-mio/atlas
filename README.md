# Polaris Atlas

기획(PRD · IA · 정책 정의표 · 사용자 흐름 · 화면 설계) → 개발(개발 문서 · 이슈) → QA를 한 곳에서 **실시간으로 함께 쓰는** 팀용 웹 서비스다. 팀원 각자의 AI 에이전트가 MCP로 같은 문서를 읽고 쓴다.

- 설계 요약: [docs/architecture.md](docs/architecture.md) · [docs/realtime-sync.md](docs/realtime-sync.md) · [docs/permissions.md](docs/permissions.md) · [docs/design-system.md](docs/design-system.md) · [docs/mcp.md](docs/mcp.md)
- 에이전트용 최소 규칙: [AGENTS.md](AGENTS.md)(`CLAUDE.md`가 이것을 불러온다)

## 빠른 시작

필요한 것: Node 24(`.nvmrc`) · pnpm 10.25 · Docker

```bash
pnpm install                          # git 훅(.githooks)도 함께 걸린다
cp apps/api/.env.example apps/api/.env
openssl rand -base64 32               # 나온 값을 apps/api/.env의 INVITE_LINK_KEY에 넣는다
pnpm db:up                            # Postgres · Mailpit · S3 호환 저장소
pnpm db:migrate
pnpm dev                              # API :3000 · 웹 http://localhost:5173
```

- 가입은 초대제다. 처음 쓰는 계정은 `.env`의 `SIGNUP_ALLOWLIST`에 이메일을 넣어 둔다. 그 뒤 팀원은 앱에서 초대한다. `PUBLIC_SIGNUP=true`로 두면 초대 없이도 누구나 가입한다(기본 `false`).
- 이메일 인증번호 · 초대 메일은 Mailpit(http://localhost:8025)에서 본다.
- Google · GitHub 로그인은 `.env`에 OAuth 앱 값을 넣어야 켜진다. 비워 두면 그 버튼만 503이다.

| 명령                          | 하는 일                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`                  | prettier + 타입 검사 + 린트 + 테스트(바뀐 패키지) + 레포 규칙. **PR 전에 통과할 때까지**                            |
| `pnpm test --filter <패키지>` | 한 패키지 테스트(예: `@polaris/web`, `@polaris/api`)                                                                |
| `pnpm db:migrate`             | Prisma 마이그레이션 만들기 · 적용                                                                                   |
| `pnpm e2e`                    | E2E(`e2e/`, Playwright): API :3100 · 웹 :5180을 띄워 디자인 캔버스 단축키 확인. `pnpm db:up` · `pnpm db:migrate` 뒤 |

## 개발 주의사항

### 구조 · 경계

- 레포 구조와 새 코드를 둘 곳은 [AGENTS.md](AGENTS.md)와 [docs/architecture.md](docs/architecture.md)를 따른다. 의존 방향(`routes → features → editors → ui`, 패키지 간 방향)은 ESLint가 막는다.
- 다른 기능의 내부 파일을 import하지 않는다. `features/<이름>/index.ts`에서 내보낸 것만 쓴다.
- 기능 폴더 안은 `components` · `hooks` · `lib` · `api`로 나눈다. 테스트는 대상 파일 옆에 둔다.
- 라우트 파일에는 로직을 두지 않는다. 기능을 조합만 한다.

### 데이터 · 실시간

- 새 데이터는 먼저 **원본이 어디인지** 정한다. 서버 데이터는 TanStack Query + SSE 무효화, 문서 내용은 Y.Doc이다 → [docs/realtime-sync.md](docs/realtime-sync.md)
- 문서 내용은 `packages/doc-model` **명령으로만** 쓴다. 컴포넌트에서 `Y.Map.set` 등을 직접 부르지 않는다.
- 서비스에서 DB를 바꾼 뒤 다른 사람 화면에 반영하려면, **트랜잭션 커밋 뒤** `RealtimeBus.publish`를 부른다.
- 편집기는 React StrictMode(개발 모드 이중 마운트)와 실제 협업 연결 조건으로 테스트한다. 한글 입력은 사람이 직접 확인한다.

### 권한 · 보안

- 권한은 `packages/policy`의 `can()` 하나로 판정한다. 새 권한이 필요하면 액션을 추가하고, 역할을 직접 비교하지 않는다 → [docs/permissions.md](docs/permissions.md)
- DB 접근은 `db.tenant(workspaceId)`로 팀 범위를 고정한다. 새 테넌트 테이블은 `workspace_id` + 복합 외래키 + `tenant-scope.ts` 등록까지 해야 한다.
- 원시 SQL은 `apps/api/src/infra`에서만 쓴다.
- `.env` · 키 · 토큰 값은 커밋 · 로그 · PR · 이슈에 남기지 않는다. 키 이름만 `.env.example`에 둔다(gitleaks와 레포 규칙이 검사한다).
- 인증 · 토큰 · 암호화 · 권한을 바꾸는 PR은 사람이 방식을 확인한 뒤 머지한다.

### API · 스키마

- 입력 · 출력 계약은 `packages/schema`의 Zod가 원본이다. 순서: schema → service → controller(REST) / mcp 도구.
- 오류는 `AppError` + `ErrorCode`로 던진다. 응답은 problem+json 형식이다.
- **이미 적용된 마이그레이션 파일은 고치지 않는다.** 새 마이그레이션을 만든다(레포 규칙이 검사한다).

### 화면

- 화면을 만들거나 고치기 전에 [docs/design-system.md](docs/design-system.md)와 `apps/web/src/ui`를 본다. hex 색 금지, 의미 토큰 · `@/ui` 컴포넌트만 쓴다. AI에게 시킬 때도 이 규칙을 지시문에 넣는다.
- 화면은 피그마 와이어프레임의 화면 키(C04 · L01 …)를 기준으로 맞추고, 문구도 그대로 쓴다.

### 코드 스타일

- TypeScript `any` 금지, 매직 넘버 · 문자열은 상수로 둔다. 상대 경로(`../`) 대신 `@/` 절대 경로를 쓴다.
- 한 파일 · 함수 · 훅은 한 가지 책임만 진다. UI는 컴포넌트, 데이터는 훅 · 서비스, 계산은 순수 함수로 나눈다.
- 쓸데없는 주석은 쓰지 않는다. 왜 그렇게 했는지가 코드만으로 안 보일 때만 쓴다.

### 테스트

- 단위 테스트는 소스 옆 `*.test.ts`, 편집기 · 화면은 `*.browser.test.tsx`(Vitest 브라우저 모드), API 통합은 `apps/api/test/`.
- `fix/` 브랜치는 테스트를 하나 이상 더하거나 고쳐야 한다. 고친 버그가 다시 생기면 실패하는 테스트를 넣는다.
- 끌기 · 포커스처럼 실제 입력이 중요한 동작은 실제 포인터 · 키보드로 테스트한다.

### Git · PR

- **main에 직접 push · force push 금지**(pre-push 훅이 막는다). 브랜치 → PR → CI 통과 → squash 머지.
- 브랜치 이름: `<type>/<작업 키>-<slug>`. type은 `feat · fix · refactor · chore · docs · test · remove`, 작업 키는 `W<두 자리>-<두 자리>` 형식이다(`pr-meta` CI가 검사한다). 예: `feat/W17-01-qa-model`. 형식을 바꾸려면 `.github/workflows/pr-meta.yml`의 패턴을 함께 고친다.
- 커밋 · PR 제목: `prefix: 한국어 제목`. 본문은 `- 무엇을 / 왜` 불릿으로 쓴다. 커밋 하나는 작업 하나다.
- PR 본문은 템플릿(`Closes #이슈` · 바꾼 것 · 테스트 · 스스로 정한 것 · 막힌 것)을 채운다.
- 브랜치가 main보다 뒤처지면 rebase하지 말고 `git merge origin/main`으로 합친다(force push 금지 때문).
- 머지는 CI 통과 뒤 squash로 한다. `scripts/loop/merge.sh <PR>`는 CI를 기다리고, 뒤처진 브랜치를 갱신한 뒤 머지해 준다.
- 머지 전에 그 PR을 작업하지 않은 세션이 리뷰한다. 리뷰 결과는 PR 댓글 하나로 남기고, 첫 두 줄을 아래 꼴로 쓴다.
  ```
  리뷰 판정: 통과        (또는 리뷰 판정: 고침 필요)
  검토 커밋: <검토한 sha 앞 7자리 이상>
  ```
  `merge.sh`는 첫 줄이 `리뷰 판정:`인 마지막 댓글이 통과이고, 검토 커밋이 머지할 head이거나 그 뒤 커밋이 모두 GitHub 브랜치 업데이트로 생긴 main 따라잡기 merge(committer `web-flow` · 부모 둘 중 하나가 main)일 때만 머지한다. 리뷰 뒤 일반 커밋이나 로컬에서 만든 merge(`git merge origin/main`, 충돌이 없어도)가 생기면 다시 리뷰받는다.
- `merge.sh` 종료 코드: `0` 머지됨 · `1` CI 실패(고쳐서 다시 부른다) · `2` 막힘(`loop:blocked`) · `3` 리뷰 미통과(이유를 로그로 남긴다. 리뷰를 요청한 뒤 다시 부른다).

### AGENTS.md

- 에이전트가 매 작업 읽는 문서라 짧게 유지한다(줄 수 상한이 있다). 규칙은 린트 · 레포 규칙으로 강제하고, 설명은 `docs/`에 둔다.
