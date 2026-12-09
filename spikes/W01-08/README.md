# W01-08 스파이크: CodeMirror 6 + y-codemirror.next 한글 IME

워크스페이스 밖 독립 패키지. 머지하지 않는다(결과는 PR 본문).

```bash
cd spikes/W01-08
pnpm install --ignore-workspace
npx playwright install chromium webkit
pnpm test        # 자동 확인 (Chromium: CDP 실제 IME 경로 + 합성 이벤트, WebKit: 합성 이벤트)
pnpm dev         # http://localhost:5178 — 사람이 직접 조합해 보는 화면
```

- `src/local-provider.js` 같은 페이지의 Y.Doc 두 개를 잇는 provider(멈춤 · 재개 · 받는 쪽 보류)
- `src/editor.js` CodeMirror 6 + `yCollab` + `Y.UndoManager`(설계 D-1, CM history 없음)
- `tests/ime.spec.js` 조합 중 원격 변경 · 줄 끝 · 문서 끝 · 실행 취소
- `tests/boundary.spec.js` 조합 시작 위치에 원격 삽입(버그 재현 · 완화안 비교). `test.fail`은 의도된 버그 재현
