# prisma

- 마이그레이션: `pnpm db:up` → `pnpm db:migrate` (`prisma migrate dev`). main에 들어간 마이그레이션 파일은 고치지 않는다(R-8).
- Prisma 스키마로 표현하지 못하는 제약(CHECK 등)은 생성된 `migration.sql` 끝에 손으로 붙이고 마이그레이션 이름에 `manual`을 넣는다(R-8).
- 복합 외래키 `(workspace_id, x_id)`의 SET NULL은 Prisma가 `workspace_id`까지 비우려 해서 실패하므로 마이그레이션 SQL에 `ON DELETE SET NULL (x_id)`로 직접 쓰고 테스트를 하나 둔다(ERD E-7). W02-01 테이블에는 해당 외래키가 없다.
