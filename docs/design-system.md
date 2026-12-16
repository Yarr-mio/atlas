# 디자인 시스템 (화면을 만들거나 고칠 때 반드시)

> **사람이든 AI든 화면 코드를 쓰기 전에 이 문서와 `apps/web/src/ui`를 먼저 본다.** 새 색 · 새 크기 · 새 버튼을 즉석에서 만들지 않는다. 디자인 시스템에 없는 것이 필요하면 토큰 · 컴포넌트를 먼저 추가하고(피그마와 코드 둘 다), 그다음 화면에 쓴다.

## 1. 원본

| 무엇              | 어디                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 피그마            | 파일 `SFo9z1n4zHchGFg7Vxohqj` · "디자인 시스템" 페이지(01 Foundations `207:2499` · 02 Icons `208:2499` · 03 Components `209:2499`) |
| 화면 와이어프레임 | 같은 파일 "디자인 와이어프레임" 페이지(`217:2908`). 화면 키(C04 · F06 · L01 …)로 찾는다                                            |
| 코드 토큰         | `apps/web/src/ui/tokens.css`. 피그마 변수와 이름이 1:1이다                                                                         |
| 코드 컴포넌트     | `apps/web/src/ui` → `@/ui`에서 import                                                                                              |

## 2. 톤

흰 카드 + 연회색 바탕, 주색 파랑 `accent`(#2563EB), 연한 배경 + 진한 글자 상태 칩, Lucide 라인 아이콘(`lucide-react`), 글꼴 Noto Sans KR(코드는 JetBrains Mono). 라이트 모드만 있다.

## 3. 토큰 규칙

- **hex · rgb를 컴포넌트에 쓰지 않는다.** hex는 `tokens.css`의 팔레트(`--palette-*`)에만 있다. 팔레트도 직접 쓰지 않고 **의미 토큰**(`--color-*`)만 쓴다.
- Tailwind v4 `@theme`에 토큰이 연결되어 있어 클래스로 쓴다: `bg-surface-subtle` · `text-text-secondary` · `border-border-subtle` · `text-accent` · `bg-status-success-bg` …
- 피그마 이름 → 코드 이름: `surface/subtle` → `--color-surface-subtle`. 끝의 `/default`는 뺀다(`accent/default` → `--color-accent`).
- 간격은 4px 단위(`space/n` = n×4), 모서리 `radius/{sm 4, control 8, card 12, modal 16}`, 컨트롤 높이 28 · 36 · 44.
- 글자는 텍스트 스타일 단계(제목 24 · H1 20 · H2 18 · H3 16 · 본문 15/14/13 · 캡션 12 · 라벨 11)를 따른다.
- 상태 색은 상태 → 톤 표(neutral · info · review · success · warning · danger)를 따른다. 새 상태도 이 여섯 톤 중 하나에 배정한다.

## 4. 공통 컴포넌트 (`@/ui`)

`Button`(Primary · Secondary · Ghost · Danger × sm · md · lg) · `IconButton` · `Input` · `TextArea` · `Select` · `Menu` · `Popover` · `Dialog` · `Toast` · `Badge` · `Avatar` · `Card`(설정 묶음) · `SettingsTable`(설정 · 휴지통 표) · `FilePicker`(숨은 파일 칸 + 막힘 토스트) · `cx`

- 버튼 · 입력칸 · 메뉴 · 대화상자를 화면에서 새로 만들지 않고 이것을 쓴다. 변형이 모자라면 `ui`에 변형을 추가하고 브라우저 테스트를 붙인다.
- 아이콘만 있는 버튼은 `IconButton` + `aria-label`(+ 툴팁)을 쓴다.
- 대화상자 · 메뉴의 포커스 · 키보드(Esc · 방향키)는 컴포넌트가 처리한다. 직접 만들면 접근성 테스트가 깨진다.

## 5. 화면 패턴

- 캔버스 편집기: 아래 가운데 떠 있는 도구 모음, 오른쪽 속성 패널(캔버스를 덮지 않고 폭을 줄임), 확대 조절은 오른쪽 아래.
- 기획 문서 머리: 문서 아이콘 타일 · 종류 이름 · `⋯` 메뉴 · Primary `새 버전`.
- 빈 상태 · 오류 · 확인 창 문구는 와이어프레임의 문구를 그대로 쓴다.

## 6. AI 에이전트에게 시킬 때

에이전트 지시문(CLAUDE.md · AGENTS.md · 프롬프트)에 다음을 넣는다.

```
화면 코드를 쓰기 전에 docs/design-system.md와 apps/web/src/ui/index.ts를 읽어라.
색 · 간격 · 글자는 tokens.css의 의미 토큰(Tailwind 클래스)만 쓰고 hex를 쓰지 마라.
버튼 · 입력 · 메뉴 · 대화상자는 @/ui 컴포넌트를 써라. 없는 것이 필요하면 만들기 전에 물어라.
피그마 화면 키(예: L01)가 있으면 피그마에서 그 프레임을 보고 맞춰라.
```

ESLint가 `.tsx`의 hex 색을 오류로 막는다(`packages/config/eslint/react.js`). `.ts` · 인라인 style 값처럼 린트가 못 잡는 곳은 리뷰에서 확인한다.
