# Polaris

## 명령어

pnpm dev | pnpm check (작업 끝에 반드시, 통과할 때까지) | pnpm test --filter <pkg> | pnpm db:migrate | pnpm e2e (db:up · db:migrate 뒤)

## 구조

apps/web Vite + React + TanStack Router
src/routes 라우트: 기능 조합만, 로직 없음
src/features 기능 단위 폴더. 밖에서는 features/<이름>/index.ts만 import
src/editors 편집 엔진 + 편집 화면 (문서 타입별)
features·editors/<이름>/ index.ts + components(tsx·css) · hooks(use*·context) · lib(React 없는 ts) · api(서버 호출). 하위 영역 폴더도 같은 규칙, testing/은 그대로
src/ui 디자인 시스템(토큰 · 공통 컴포넌트)
src/shared 기능에 속하지 않는 공통 코드
apps/api NestJS 한 프로세스: REST + MCP + Hocuspocus + SSE
src/modules/<도메인> module · service · controller · dto
src/mcp, src/collab, src/events 어댑터: 모듈 서비스만 호출
src/infra Prisma(테넌트 범위) · S3 · 캐시. 원시 SQL은 여기만
prisma/ schema.prisma, migrations/ (적용된 파일 수정 금지)
packages/schema Zod 원본: API · MCP 입력 · 문서 연산 · enum
packages/policy can() 역할→액션
packages/doc-model Y.Doc 구조 · 선택 함수 · 쓰기 명령 (React · DOM 금지)
packages/config tsconfig · ESLint · Prettier

## 의존 방향

web → doc-model · policy · schema / api → doc-model · policy · schema / doc-model → schema
web 안: routes → features → editors → ui

## 새 코드를 둘 곳

새 API: schema에 Zod → modules/<도메인> service → controller(REST)·mcp(도구)
문서 편집: doc-model 명령으로만. 컴포넌트에서 Y.Map.set 직접 호출 금지
테스트: 단위는 소스 옆 *.test.ts, 편집기는 *.browser.test.ts, API 통합은 apps/api/test/, E2E는 e2e/

## 설계 문서

vault Projects/polaris-atlas/main (이후 Polaris 개발 문서)
