# W01-07 스파이크 (머지하지 않음)

루트 워크스페이스와 분리된 패키지다. 결과는 PR 본문에 있다.

```bash
pnpm install
pnpm db:up && sleep 3 && pnpm prisma:migrate && pnpm exec prisma generate
pnpm a        # (a) 복합 외래키 테넌트 격리
pnpm b        # (b) NestJS + MCP Streamable HTTP
pnpm db:down
```
