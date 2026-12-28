# 아키텍처

Atlas는 기획 → 개발 → QA 문서를 한 곳에서 함께 쓰는 **멀티테넌트 웹 SaaS**다. 여러 사람이 같은 문서를 실시간으로 고치고, 팀원 각자의 AI 에이전트가 MCP로 같은 데이터에 들어온다.

## 한 장 그림

```
[브라우저: React SPA] ──REST · SSE──┐        ┌── 팀원 AI 에이전트 ── HTTPS /mcp (구현 예정)
                     ──WebSocket──┤        │
                                  ▼        ▼
                    [nginx] → [api: NestJS 프로세스 하나]
                                REST · Hocuspocus(실시간) · SSE · MCP · cron
                                  │                     │ presigned URL
                                  ▼                     ▼
                 [PostgreSQL: Y.Doc 바이트 + 조회용 투영 테이블]   [S3: 이미지 · 첨부]
```

- 문서 원본은 **앱 DB**에 있다. 레포나 외부 서비스가 원본이 아니다.
- 서버는 **한 대**를 전제로 한다(EC2 + Docker Compose). 그래서 실시간 알림 버스 · 사용량 제한 · 캐시가 지금은 **프로세스 메모리**에 있다. 서버를 늘리는 시점에 Redis로 바꾼다.
- Hocuspocus는 API와 **같은 프로세스**에 있다. MCP로 들어온 수정이 편집 중인 문서에 내부 호출로 바로 들어가게 하려는 것이다.

## 스택

| 층     | 선택                                                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 프론트 | Vite + React 19 + TanStack Router · TanStack Query, 편집 화면은 React Flow(캔버스) · ProseMirror(블록) · CodeMirror 6(개발 문서)          |
| 백엔드 | NestJS: REST + Hocuspocus 웹소켓(`/collab`) + SSE(`/workspaces/:ws/events`), 나중에 MCP(`/mcp`). 웹 개발 서버는 `/api`를 API로 프록시한다 |
| 실시간 | Yjs + Hocuspocus. **문서 1개 = Y.Doc 1개**                                                                                                |
| 계약   | `packages/schema`의 Zod가 단일 원본이다. REST 입력 · MCP 입력 · 문서 연산 · enum이 모두 여기서 나온다                                     |
| DB     | PostgreSQL + Prisma, 기본키 UUIDv7, `pg_trgm` 검색                                                                                        |
| 파일   | S3 presigned PUT · GET(로컬은 S3 호환 저장소)                                                                                             |
| 인증   | Google · GitHub · 이메일 인증번호, 서버 저장 세션 쿠키. 에이전트는 개인 토큰(PAT), 나중에 MCP OAuth                                       |
| CI     | GitHub Actions(`check` · `pr-meta` · `gitleaks`), Vitest(단위 + Playwright 위 브라우저 모드)                                              |

## 모노레포

```
apps/web          Vite + React SPA
  src/routes        라우트: 기능 조합만, 로직 없음
  src/features      기능 단위 폴더. 밖에서는 features/<이름>/index.ts만 import
  src/editors       문서 종류별 편집 엔진 + 편집 화면(prd · ia · policy · flow · canvas · blocks)
  src/ui            디자인 시스템(토큰 · 공통 컴포넌트)
  src/shared        기능에 속하지 않는 공통 코드(협업 연결 · 실행 취소 · 쿼리 · 오른쪽 패널 등)
apps/api          NestJS
  src/modules/<도메인>   module · service · controller · dto
  src/collab, src/events, (src/mcp)   어댑터: 모듈 service만 부른다
  src/infra         Prisma(테넌트 범위) · S3 · 메일 · 실시간 버스. 원시 SQL은 여기만
  prisma/           schema.prisma, migrations/(이미 적용된 파일은 고치지 않는다)
packages/schema   Zod 원본
packages/policy   can(): 역할 → 액션
packages/doc-model  Y.Doc 구조 · 선택 함수 · 쓰기 명령(React · DOM 금지)
packages/config   tsconfig · ESLint · Prettier
```

**기능 폴더 안**은 `index.ts` + `components/`(tsx · css) · `hooks/`(use* · context) · `lib/`(React 없는 ts) · `api/`(서버 호출)로 나눈다. 하위 영역 폴더도 같은 규칙을 따르고, `testing/`은 그대로 둔다.

## 의존 방향 (ESLint가 막는다)

```
web → doc-model · policy · schema        api → doc-model · policy · schema        doc-model → schema
web 안: routes → features → editors → ui     (거꾸로 import 금지, shared → features 금지)
```

## 새 코드를 둘 곳

| 만들 것          | 순서                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| 새 API           | `packages/schema`에 Zod → `modules/<도메인>` service → controller(REST) · mcp 도구                            |
| 문서 편집 기능   | `packages/doc-model`에 명령 추가 → 편집기는 그 명령만 부른다. 컴포넌트에서 `Y.Map.set`을 직접 부르지 않는다   |
| 새 화면          | `features/<이름>/components` + 라우트는 조합만                                                                |
| 새 테넌트 테이블 | `workspace_id` + 복합 외래키, `infra/prisma/tenant-scope.ts`의 목록에 추가 → [permissions.md](permissions.md) |

## 인프라 현황

- **로컬**: `docker-compose.yml`이 Postgres · Mailpit(메일 확인) · S3 호환 저장소를 띄운다. 포트는 `127.0.0.1`에만 열어 다른 기기에서는 접속할 수 없다. API와 웹은 `pnpm dev`로 띄운다.
- **운영**: 아직 없다. EC2 1대 + Docker Compose(nginx · web · api · db)로 계획했다. 모니터링 · DB 백업 · 이미지 레지스트리 · 배포 방식은 인프라 담당이 정한다.
- 로컬과 운영의 차이: 메일 SES, S3는 역할(IAM)로 접근, nginx 웹소켓 프록시, nginx 수에 맞춘 `TRUST_PROXY_HOPS`(요청자 IP별 한도), 운영용 `INVITE_LINK_KEY` 등 비밀 값.
