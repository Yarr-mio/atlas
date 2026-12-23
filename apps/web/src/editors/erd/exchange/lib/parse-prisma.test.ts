import { describe, expect, it } from 'vitest';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';

const SCHEMA = `datasource db {
  provider = "postgresql"
}

enum PostingState {
  open
  closed
}

/// 회원
model User {
  id        String  @id @default(uuid()) @db.Uuid
  /// 로그인 메일
  email     String  @unique @map("email_address")
  nick      String? @db.VarChar(40) /// 별명
  state     PostingState @default(open)
  label     String  @default("a'b")
  profile   Profile?
  saved     SavedPosting[]
  tags      Tag[]

  @@map("users")
}

model Profile {
  id     Int  @id @default(autoincrement())
  userId String @unique @map("user_id") @db.Uuid
  user   User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model SavedPosting {
  userId    String @db.Uuid
  postingId Int
  updatedAt DateTime @updatedAt
  user      User   @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@id([userId, postingId])
  @@index([postingId])
}

model Tag {
  id    Int    @id
  users User[]
}
`;

describe('Prisma schema 읽기', () => {
  it('모델 · 타입 · 이름 매핑 · 관계를 읽는다', () => {
    const { source, issues } = parsePrisma(SCHEMA);
    expect(source.partial).toBe(false);
    expect(source.tables.map(({ name }) => name)).toEqual([
      'users',
      'profile',
      'saved_posting',
      'tag',
    ]);
    expect(source.tables[0]).toEqual({
      name: 'users',
      comment: '회원',
      columns: [
        {
          name: 'id',
          dataType: 'uuid',
          pk: true,
          nullable: false,
          unique: false,
          defaultValue: 'uuid()',
          comment: '',
        },
        expect.objectContaining({
          name: 'email_address',
          dataType: 'text',
          unique: true,
          comment: '로그인 메일',
        }),
        expect.objectContaining({
          name: 'nick',
          dataType: 'varchar(40)',
          nullable: true,
          comment: '별명',
        }),
        expect.objectContaining({
          dataType: 'posting_state',
          defaultValue: 'open',
        }),
        expect.objectContaining({ defaultValue: "'a''b'" }),
      ],
    });
    expect(source.tables[2]?.columns.map(({ pk }) => pk)).toEqual([
      true,
      true,
      false,
    ]);
    expect(source.relations).toEqual([
      {
        from: { table: 'users', column: 'id' },
        to: { table: 'tag', column: 'id' },
        cardinality: 'many_to_many',
        onDelete: null,
      },
      {
        from: { table: 'users', column: 'id' },
        to: { table: 'profile', column: 'user_id' },
        cardinality: 'one_to_one',
        onDelete: 'cascade',
      },
      {
        from: { table: 'users', column: 'id' },
        to: { table: 'saved_posting', column: 'userId' },
        cardinality: 'one_to_many',
        onDelete: 'set_null',
      },
    ]);
    expect(issues.every(({ unread }) => !unread)).toBe(true);
  });

  it('못 읽는 줄은 줄 번호와 함께 알리고 나머지는 읽는다', () => {
    const { source, issues } = parsePrisma(`model Post {
  id Int @id
  oops
  kind Unknown
  area Unsupported("circle")?
}
type Address { street String }`);
    expect(source.partial).toBe(true);
    expect(source.tables[0]?.columns.map(({ dataType }) => dataType)).toEqual([
      'integer',
      'Unsupported("circle")?',
    ]);
    expect(
      issues.filter(({ unread }) => unread).map(({ line }) => line),
    ).toEqual([3, 4, 7]);
  });

  it('같은 이름의 필드가 둘이면 못 읽은 것으로 쳐 아무것도 지우지 않게 한다', () => {
    const { source } = parsePrisma(
      'model A {\n  x Int @map("one")\n  x Int @map("two")\n}',
    );
    expect(source.partial).toBe(true);
    expect(source.tables[0]?.columns.map(({ name }) => name)).toEqual(['one']);
  });

  it('기본값에 인자 이름을 적어도 값만 읽는다', () => {
    const { source } = parsePrisma(
      'model A {\n  x Int @default(value: 0)\n  y String @default(value: "a")\n}',
    );
    expect(
      source.tables[0]?.columns.map(({ defaultValue }) => defaultValue),
    ).toEqual(['0', "'a'"]);
  });
});
