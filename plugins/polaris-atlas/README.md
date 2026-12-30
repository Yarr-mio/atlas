# Polaris Atlas Claude Code 플러그인

Polaris Atlas 원격 MCP 서버(`/mcp`, Streamable HTTP) 연결 설정과 워크플로우 스킬 5종, 타 클라이언트용 지침 템플릿을 담은 배포 패키지입니다.

## 포함 구성

```text
plugins/polaris-atlas/
├── .claude-plugin/plugin.json        # 플러그인 메타데이터
├── .mcp.json                         # 원격 Streamable HTTP 서버 설정 (type: http)
├── skills/
│   ├── polaris-status/SKILL.md       # 맥락 · 팀 현황 · 이슈 · 인계 · 댓글
│   ├── polaris-dev-docs/SKILL.md     # 개발 문서 조회 · H2 섹션 수정 · 되돌리기
│   ├── polaris-common-docs/SKILL.md  # API 명세 · ERD · 아키텍처 · 환경 수정 · 되돌리기
│   ├── polaris-planning-edit/SKILL.md# 기획 5종 부분 편집 · 4단 정책 · 제안 · 변경 노트 초안
│   └── polaris-qa/SKILL.md           # QA 건 · Y.Doc TC 분할 읽기 · 초안 시트 추가 · 버그 작성과 분류 · 담당 버그 처리
└── templates/AGENTS.md               # 타 MCP 클라이언트(Codex · Cursor · Gemini CLI)용 지침 예시
```

## 1. Claude Code 연결

### 방법 A — 플러그인 디렉터리로 바로 실행

운영 또는 로컬 서버 주소를 `POLARIS_ATLAS_URL` 환경 변수로 지정합니다(미지정 시 `http://localhost:5173`).

```bash
export POLARIS_ATLAS_URL=https://atlas.example.com
claude --plugin-dir ./plugins/polaris-atlas
```

### 방법 B — CLI로 원격 MCP 서버 직접 등록

```bash
claude mcp add --transport http polaris-atlas https://atlas.example.com/mcp
```

### 인증 흐름

- **OAuth 2.1 (권장)**: 첫 연결 시 서버가 `401` + `WWW-Authenticate` (`/.well-known/oauth-protected-resource`)를 반환하면 브라우저가 자동으로 열려 **J03 동의 화면**(`/oauth/consent`)에서 계정 · 팀 · 프로젝트 · 스코프(6종)를 승인합니다. (RFC 9728 기본 경로 및 `/mcp` 경로 별칭, RFC 8414, PKCE `S256`, Refresh Rotation 지원)
- **PAT (CI · 헤드리스 환경)**: 웹의 개인 설정 → **고급 (PAT)**(`F02`)에서 만료일과 최소 스코프를 지정해 토큰을 발급한 뒤, 클라이언트의 HTTP 헤더 `Authorization: Bearer <pat>`로 설정합니다.

## 2. 타 클라이언트(Codex · Cursor · Gemini · ChatGPT) 연결

1. 원격 MCP 엔드포인트 URL: `https://atlas.example.com/mcp` (`Streamable HTTP`)
2. OAuth 2.1을 지원하는 클라이언트는 URL만 등록하면 자동 탐색(`/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp`, `/.well-known/oauth-authorization-server`)으로 연결됩니다.
3. 명령줄에서 등록하기 (웹의 개인 설정 → **연결된 앱** 가이드와 같은 명령):

```bash
# Codex: 등록하면 브라우저 동의 화면이 열림. 다시 로그인할 때는 codex mcp login polaris-atlas
codex mcp add polaris-atlas --url https://atlas.example.com/mcp

# Gemini: 개인 Google 계정은 Antigravity CLI. 등록 뒤 agy에서 /mcp로 로그인
agy mcp add polaris-atlas https://atlas.example.com/mcp

# Gemini CLI: 회사 계정 · API 키. 등록 뒤 /mcp auth polaris-atlas로 로그인
gemini mcp add --scope user --transport http polaris-atlas https://atlas.example.com/mcp
```

4. PAT를 쓰는 경우 HTTP 헤더 설정 예시:

```json
{
  "mcpServers": {
    "polaris-atlas": {
      "type": "http",
      "url": "https://atlas.example.com/mcp",
      "headers": {
        "Authorization": "Bearer ${POLARIS_ATLAS_PAT}"
      }
    }
  }
}
```

5. 작업 디렉터리의 `AGENTS.md`에 [`templates/AGENTS.md`](./templates/AGENTS.md) 내용을 복사하고, 필요 시 `skills/*/SKILL.md`를 각 클라이언트의 스킬/프롬프트 폴더에 배치하세요.

## 3. 스코프 6종 · 기획 문서 4단 쓰기 정책

| 스코프        | 허용 범위                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------- |
| `read`        | 맥락 · 검색 · 링크 · 전 도메인 읽기                                                       |
| `propose`     | 기획 문서 제안만 생성(프로젝트 설정과 무관하게 항상 `propose_all`)                        |
| `write`       | 기획 문서 쓰기(프로젝트 정책 따름) · 개발/공통 문서 직접 쓰기 · 변경 노트 초안 · 되돌리기 |
| `comment`     | 댓글 읽기 · 작성                                                                          |
| `issue:write` | 이슈 생성 · 수정 · 진행/인계 기록                                                         |
| `qa:write`    | QA 건 보조 수정 · TC 새 시트 초안 추가 · 버그 작성 · 분류 · 처리 · 댓글 · 추적 링크 연결  |

| 프로젝트 정책(`agentPlanningWritePolicy`) | 추가      | 수정 · 삭제            |
| ----------------------------------------- | --------- | ---------------------- |
| `propose_all` (모두 제안)                 | 제안      | 제안                   |
| `propose_edits` (수정만 제안, 기본값)     | 바로 반영 | 제안                   |
| `propose_creates` (생성만 제안)           | 제안      | 바로 반영(역연산 저장) |
| `direct_all` (모두 바로 반영)             | 바로 반영 | 바로 반영(역연산 저장) |

비어 있던 절 · 셀 · 칸을 채우는 것도 추가입니다. 이미 있던 내용을 바꾸거나 덧붙이면 수정입니다.
