import { describe, expect, it } from 'vitest';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';

const lines = (issues: ReturnType<typeof parseDbml>['issues']) =>
  issues.map(({ line, message, unread }) => [line, unread, message]);

describe('DBML 읽기', () => {
  it('테이블 · 컬럼 설정 · 관계를 읽는다', () => {
    const { source, issues } = parseDbml(`
Table public.user as U [note: '회원'] {
  id uuid [pk]
  email "character varying" [not null, unique, note: 'it\\'s mail']
  tags text[] // 주석
  state varchar(20) [not null, default: 'on']
  created_at timestamp [default: \`now()\`]
  score int [default: -1.5, null]
}
/* 여러 줄
   주석 */
Table saved_posting {
  id int [primary key]
  user_id uuid [ref: > U.id]
  posting_id uuid
  Note: '''저장한 공고'''
}
Table posting { id uuid [pk] }
Ref saved: posting.id < saved_posting.posting_id [delete: set null]
`);
    expect(lines(issues)).toEqual([
      [19, false, '관계 이름은 가져오지 않습니다'],
    ]);
    expect(source.partial).toBe(false);
    const [user, saved] = source.tables;
    expect(user).toMatchObject({ name: 'user', comment: '회원' });
    expect(user?.columns).toEqual([
      expect.objectContaining({ name: 'id', pk: true, nullable: false }),
      expect.objectContaining({
        name: 'email',
        dataType: 'character varying',
        nullable: false,
        unique: true,
        comment: "it's mail",
      }),
      expect.objectContaining({ dataType: 'text[]', nullable: true }),
      expect.objectContaining({
        dataType: 'varchar(20)',
        defaultValue: "'on'",
      }),
      expect.objectContaining({ defaultValue: 'now()' }),
      expect.objectContaining({ defaultValue: '-1.5', nullable: true }),
    ]);
    expect(saved?.comment).toBe('저장한 공고');
    expect(source.relations).toEqual([
      {
        from: { table: 'user', column: 'id' },
        to: { table: 'saved_posting', column: 'user_id' },
        cardinality: 'one_to_many',
        onDelete: null,
      },
      {
        from: { table: 'posting', column: 'id' },
        to: { table: 'saved_posting', column: 'posting_id' },
        cardinality: 'one_to_many',
        onDelete: 'set_null',
      },
    ]);
  });

  it('못 읽는 문법은 줄 번호와 함께 알리고 나머지는 읽는다', () => {
    const { source, issues } = parseDbml(`Table user {
  id uuid [pk]
  broken
  ~timestamps
}
TablePartial timestamps {
  created_at timestamp
}
Ref: user.id > ghost.id
constructor x`);
    expect(source.partial).toBe(true);
    expect(source.tables[0]?.columns.map(({ name }) => name)).toEqual(['id']);
    expect(lines(issues)).toEqual([
      [3, true, '읽지 못했습니다: broken'],
      [4, true, '읽지 못했습니다: ~timestamps'],
      [6, true, '읽지 못했습니다: TablePartial timestamps'],
      [9, true, '관계의 테이블이나 컬럼을 찾지 못했습니다'],
      [10, true, '읽지 못했습니다: constructor x'],
    ]);
  });

  it('ERD가 담지 않는 것은 알리되 못 읽은 것으로 치지 않는다', () => {
    const { source, issues } = parseDbml(`Project atlas { database_type: 'x' }
Enum state { on off }
Table user_role {
  user_id int
  role_id int [increment]
  indexes {
    (user_id, role_id) [pk]
    role_id [unique]
    (role_id, user_id) [name: 'i']
  }
}`);
    expect(source.partial).toBe(false);
    expect(source.tables[0]?.columns).toEqual([
      expect.objectContaining({ pk: true, unique: false }),
      expect.objectContaining({ pk: true, unique: true }),
    ]);
    expect(issues.map(({ line }) => line)).toEqual([1, 2, 5, 9]);
  });

  it('이름을 규칙에 맞게 바꾸면 알리고, 바꿀 수 없거나 겹치면 못 읽은 것으로 친다', () => {
    const { source, issues } = parseDbml(`Table SavedPosting {
  "user id" int
  user_id int
}
Table saved_posting { id int }
Table "공고" { id int }`);
    expect(source.tables.map(({ name }) => name)).toEqual(['saved_posting']);
    expect(lines(issues)).toEqual([
      [1, false, '테이블 이름을 바꿔 넣습니다: SavedPosting → saved_posting'],
      [2, false, '컬럼 이름을 바꿔 넣습니다: user id → user_id'],
      [3, true, '같은 이름의 컬럼이 또 있습니다: user_id'],
      [5, true, '같은 이름의 테이블이 또 있습니다: saved_posting'],
      [6, true, '테이블로 쓸 수 없는 이름이거나 주석이 깁니다: 공고'],
    ]);
  });

  it('닫지 않은 괄호 · 따옴표를 알린다', () => {
    expect(lines(parseDbml('Table a {\n  id int').issues)).toEqual([
      [1, true, '{ 를 닫지 않았습니다'],
    ]);
    const quote = parseDbml("Table a {\n  id int [note: 'x]\n}");
    expect(quote.issues.map(({ line }) => line)).toEqual([2, 2]);
    expect(quote.source.partial).toBe(true);
  });

  it('여러 컬럼을 묶은 관계는 짝마다 선으로 잇는다', () => {
    const { source } = parseDbml(`Table a { x int
 y int }
Table b { x int
 y int }
Ref: a.(x, y) > b.(x, y)`);
    expect(source.relations.map(({ from, to }) => [from, to])).toEqual([
      [
        { table: 'b', column: 'x' },
        { table: 'a', column: 'x' },
      ],
      [
        { table: 'b', column: 'y' },
        { table: 'a', column: 'y' },
      ],
    ]);
  });

  it('괄호의 짝이 맞지 않으면 못 읽은 것으로 쳐 아무것도 지우지 않게 한다', () => {
    const { source, issues } = parseDbml('Table a {\n  id int [pk)\n}');
    expect(source.partial).toBe(true);
    expect(lines(issues)).toEqual([[2, true, '괄호의 짝이 맞지 않습니다']]);
    expect(parseDbml('Table a {\n  id int pk]\n}').source.partial).toBe(true);
  });

  it('indexes가 컬럼보다 앞에 와도 PK · UNIQUE를 읽는다', () => {
    const { source } = parseDbml(`Table a {
  indexes {
    id [pk]
    code [unique]
  }
  id int
  code int
}`);
    expect(source.partial).toBe(false);
    expect(source.tables[0]?.columns).toEqual([
      expect.objectContaining({ pk: true, nullable: false }),
      expect.objectContaining({ unique: true }),
    ]);
  });

  it('1:1은 공식 도구처럼 오른쪽이, 컬럼 설정이면 그 컬럼이 외래키다', () => {
    const tables = 'Table a { id int [pk] }\n';
    const ends = (text: string) => parseDbml(text).source.relations[0];
    const expected = {
      from: { table: 'a', column: 'id' },
      to: { table: 'b', column: 'id' },
    };
    expect(
      ends(`${tables}Table b { id int [pk] }\nRef: a.id - b.id`),
    ).toMatchObject(expected);
    expect(ends(`${tables}Table b { id int [pk, ref: - a.id] }`)).toMatchObject(
      expected,
    );
  });

  it('관계 · 인덱스에서 가져오지 않는 설정과 겹친 관계를 줄 번호와 함께 알린다', () => {
    const { source, issues } = parseDbml(`Table a { id int [pk] }
Table b {
  a_id int [ref: > a.id]
  c_id int
  indexes {
    (a_id, c_id) [pk, name: 'pk_b']
  }
}
Ref: b.a_id > a.id [delete: cascade]
Ref: b.c_id > a.id [delete: cascade, update: cascade, color: #fff]
Ref many {
  b.c_id > a.id
}`);
    expect(source.partial).toBe(false);
    expect(source.relations.map(({ onDelete }) => onDelete)).toEqual([
      null,
      'cascade',
    ]);
    const again = '같은 두 컬럼의 관계가 또 있어 앞의 것만 가져옵니다';
    expect(lines(issues)).toEqual([
      [6, false, '인덱스 설정 name은(는) 가져오지 않습니다'],
      [9, false, `${again}: a.id · b.a_id`],
      [10, false, '관계 설정 update은(는) 가져오지 않습니다'],
      [10, false, '관계 설정 color은(는) 가져오지 않습니다'],
      [11, false, '관계 이름은 가져오지 않습니다'],
      [12, false, `${again}: a.id · b.c_id`],
    ]);
  });

  it('이름 · 주석 · 기본값의 NUL을 빼고 줄 번호와 함께 알린다', () => {
    const { source, issues } = parseDbml(
      "Table us\0er [note: '회\0원'] {\n  id int\n  at text [default: 'a\0b', note: '''c\0\nd\0''']\n}",
    );
    expect(JSON.stringify(source)).not.toContain('\\u0000');
    expect(source.partial).toBe(false);
    expect(source.tables[0]).toMatchObject({ name: 'user', comment: '회원' });
    expect(source.tables[0]?.columns[1]).toMatchObject({
      defaultValue: "'ab'",
      comment: 'c\nd',
    });
    const message = '쓸 수 없는 글자(NUL)를 빼고 읽었습니다';
    expect(lines(issues)).toEqual([
      [1, false, message],
      [3, false, message],
      [4, false, message],
    ]);
  });
});
