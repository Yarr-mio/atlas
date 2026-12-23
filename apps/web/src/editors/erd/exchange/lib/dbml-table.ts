import {
  isName,
  nameList,
  pathOf,
  type RefSide,
  type Setting,
  splitSettings,
  tableKey,
} from '@/editors/erd/exchange/lib/dbml-parts';
import {
  type DraftColumn,
  type DraftTable,
  NEW_COLUMN,
} from '@/editors/erd/exchange/lib/import-draft';
import type { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
import { toSqlText } from '@/editors/erd/exchange/lib/sql-text';
import {
  isMark,
  Mark,
  sourceOf,
  type Statement,
} from '@/editors/erd/exchange/lib/statements';
import { type Token, TokenKind } from '@/editors/erd/exchange/lib/tokens';

const Word = {
  Alias: 'as',
  Note: 'note',
  Indexes: 'indexes',
  Pk: 'pk',
  PrimaryKey: 'primary key',
  Null: 'null',
  NotNull: 'not null',
  Unique: 'unique',
  Default: 'default',
  Ref: 'ref',
} as const;

const INDEX_KEYS: readonly string[] = [Word.Pk, Word.PrimaryKey, Word.Unique];
const INDEX_SKIPPED = '인덱스는 가져오지 않습니다';

/** 컬럼 줄의 관계 설정을 읽는 함수. line은 그 줄 전체, own은 그 컬럼 */
export type ReadInlineRef = (
  line: readonly Token[],
  ref: readonly Token[],
  own: RefSide,
) => void;

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type Column = Mutable<DraftColumn>;

const isWord = (token: Token | undefined, word: string) =>
  token?.kind === TokenKind.Word && token.value.toLowerCase() === word;

const textOf = (tokens: readonly Token[]) => tokens[0]?.value ?? '';

/** `이름` · `스키마.이름 as 별칭`. 읽을 수 없으면 path가 null */
function tableName(tokens: readonly Token[]) {
  const as = tokens.findIndex((token) => isWord(token, Word.Alias));
  if (as <= 0) {
    return { path: pathOf(tokens), alias: null };
  }
  const [alias, ...extra] = tokens.slice(as + 1);
  return isName(alias) && extra.length === 0
    ? { path: pathOf(tokens.slice(0, as)), alias: alias.value }
    : { path: null, alias: null };
}

export interface DbmlTable {
  readonly table: DraftTable;
  readonly alias: string | null;
}

/** `Table 이름 as 별칭 [설정] { … }` 하나를 읽는다 */
export class DbmlTableReader {
  private readonly columns: Column[] = [];
  /** 이름 → 컬럼. 줄마다 컬럼 전부를 훑지 않는다 */
  private readonly byKey = new Map<string, Column>();
  /** `indexes`는 컬럼보다 앞에 올 수도 있어 컬럼을 다 읽은 뒤에 읽는다 */
  private readonly indexes: Statement[] = [];
  private key = '';
  private comment = '';

  constructor(
    private readonly log: IssueLog,
    private readonly readRef: ReadInlineRef,
  ) {}

  read({ head, body }: Statement): DbmlTable | null {
    const { main, settings } = splitSettings(head.slice(1));
    const { path, alias } = tableName(main);
    if (!path || !body) {
      this.log.unread(head);
      return null;
    }
    this.key = tableKey(path);
    this.readTableSettings(head, settings);
    for (const line of body) {
      this.log.tick();
      this.readLine(line);
    }
    for (const { head: index } of this.indexes) {
      this.log.tick();
      this.readIndex(index);
    }
    return {
      alias,
      table: {
        key: this.key,
        name: this.key,
        line: head[0]?.line ?? 1,
        comment: this.comment,
        columns: this.columns,
      },
    };
  }

  private readTableSettings(
    head: readonly Token[],
    settings: readonly Setting[],
  ): void {
    for (const { name, value } of settings) {
      if (name === Word.Note) {
        this.comment = textOf(value);
      } else {
        this.log.skipped(head, `테이블 설정 ${name}은(는) 가져오지 않습니다`);
      }
    }
  }

  private readLine({ head, body }: Statement): void {
    const [first, second, ...rest] = head;
    if (body) {
      this.readBlock(head, body);
    } else if (isWord(first, Word.Note) && isMark(second, Mark.Colon)) {
      this.comment = textOf(rest);
    } else {
      this.readColumn(head);
    }
  }

  private readBlock(head: readonly Token[], body: readonly Statement[]): void {
    if (isWord(head[0], Word.Note)) {
      this.comment = textOf(body[0]?.head ?? []);
    } else if (isWord(head[0], Word.Indexes)) {
      for (const line of body) {
        this.indexes.push(line);
      }
    } else {
      this.log.unread(head);
    }
  }

  /** 여러 컬럼 PK는 인덱스로 적는다: `(a, b) [pk]` */
  private readIndex(head: readonly Token[]): void {
    const { main, settings } = splitSettings(head);
    const names = nameList(main);
    const has = (...words: string[]) =>
      settings.some(({ name }) => words.includes(name));
    const columns = (names ?? []).flatMap((name) => this.byKey.get(name) ?? []);
    if (names && has(Word.Pk, Word.PrimaryKey)) {
      if (columns.length !== names.length) {
        this.log.unread(head);
      }
      for (const column of columns) {
        column.pk = true;
        column.nullable = false;
      }
    } else if (names?.length === 1 && columns[0] && has(Word.Unique)) {
      columns[0].unique = true;
    } else {
      this.log.skipped(head, INDEX_SKIPPED);
      return;
    }
    this.noteIndexSettings(head, settings);
  }

  private noteIndexSettings(
    head: readonly Token[],
    settings: readonly Setting[],
  ): void {
    for (const { name } of settings) {
      if (!INDEX_KEYS.includes(name)) {
        this.log.skipped(head, `인덱스 설정 ${name}은(는) 가져오지 않습니다`);
      }
    }
  }

  private readColumn(head: readonly Token[]): void {
    const { main, settings } = splitSettings(head);
    const [name, ...type] = main;
    const [only] = type;
    if (!isName(name) || !only) {
      this.log.unread(head);
      return;
    }
    const quoted = type.length === 1 && only.kind === TokenKind.Quoted;
    const column: Column = {
      ...NEW_COLUMN,
      key: name.value,
      name: name.value,
      line: name.line,
      dataType: quoted ? only.value : sourceOf(this.log.text, type),
    };
    const has = (...words: string[]) =>
      settings.some((setting) => words.includes(setting.name));
    column.pk = has(Word.Pk, Word.PrimaryKey);
    column.unique = has(Word.Unique);
    // DBML은 적지 않으면 NULL을 받는다. PK는 받지 않는다
    column.nullable = has(Word.Null) || !(column.pk || has(Word.NotNull));
    this.columns.push(column);
    if (!this.byKey.has(column.key)) {
      this.byKey.set(column.key, column);
    }
    for (const setting of settings) {
      this.readSetting(head, column, setting);
    }
  }

  private readSetting(
    head: readonly Token[],
    column: Column,
    { name, value }: Setting,
  ): void {
    const flags: readonly string[] = [
      Word.Pk,
      Word.PrimaryKey,
      Word.Null,
      Word.NotNull,
      Word.Unique,
    ];
    if (flags.includes(name)) {
      return;
    }
    if (name === Word.Note) {
      column.comment = textOf(value);
    } else if (name === Word.Default) {
      column.defaultValue = this.defaultOf(value);
    } else if (name === Word.Ref) {
      this.readRef(head, value, { table: this.key, columns: [column.key] });
    } else {
      this.log.skipped(head, `컬럼 설정 ${name}은(는) 가져오지 않습니다`);
    }
  }

  private defaultOf(value: readonly Token[]): string {
    const [only] = value;
    if (value.length === 1 && only?.kind === TokenKind.Text) {
      return toSqlText(only.value);
    }
    return value.length === 1 && only?.kind === TokenKind.Code
      ? only.value
      : sourceOf(this.log.text, value);
  }
}
