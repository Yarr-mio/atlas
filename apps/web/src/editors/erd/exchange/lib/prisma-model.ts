import {
  type DraftColumn,
  type DraftTable,
  NEW_COLUMN,
} from '@/editors/erd/exchange/lib/import-draft';
import type { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
import {
  argOf,
  type Attribute,
  attributesOf,
  fieldList,
  ignoredArgs,
  textArg,
} from '@/editors/erd/exchange/lib/prisma-attributes';
import { toTableName } from '@/editors/erd/exchange/lib/names';
import { toSqlText } from '@/editors/erd/exchange/lib/sql-text';
import {
  isMark,
  Mark,
  sourceOf,
  type Statement,
} from '@/editors/erd/exchange/lib/statements';
import { type Token, TokenKind } from '@/editors/erd/exchange/lib/tokens';

const Attr = {
  Id: 'id',
  Unique: 'unique',
  Default: 'default',
  Map: 'map',
  Relation: 'relation',
  ModelId: '@id',
  ModelUnique: '@unique',
  ModelMap: '@map',
} as const;
const FIELDS = 'fields';
const NAME = 'name';
const VALUE = 'value';
const RELATION_COMMENT_SKIPPED = '관계 필드의 주석은 가져오지 않습니다';
const OPTIONAL = '?';
const UNSUPPORTED = 'Unsupported';
const NATIVE_PREFIX = 'db.';
const NATIVE_DOUBLE = 'DoublePrecision';
const ARRAY = '[]';

/** Prisma 기본 타입 → PostgreSQL 타입 */
const SCALARS: ReadonlyMap<string, string> = new Map([
  ['String', 'text'],
  ['Int', 'integer'],
  ['BigInt', 'bigint'],
  ['Float', 'double precision'],
  ['Decimal', 'decimal'],
  ['Boolean', 'boolean'],
  ['DateTime', 'timestamp'],
  ['Json', 'jsonb'],
  ['Bytes', 'bytea'],
]);

/** 다른 모델을 가리키는 필드. 컬럼이 아니라 관계다 */
export interface RelationField {
  readonly line: readonly Token[];
  readonly model: string;
  readonly target: string;
  readonly list: boolean;
  /** `@relation`. 없으면 undefined */
  readonly relation: Attribute | undefined;
}

export interface PrismaModel {
  readonly table: DraftTable;
  readonly relations: readonly RelationField[];
  /** 겹치지 않는 필드 묶음(@id · @unique · @@id · @@unique). 1:1인지 볼 때 쓴다 */
  readonly uniqueSets: readonly (readonly string[])[];
}

/** 모델이 아닌 이름의 뜻 */
export interface PrismaNames {
  readonly models: ReadonlySet<string>;
  readonly enums: ReadonlySet<string>;
}

interface Field {
  readonly head: readonly Token[];
  readonly name: Token;
  readonly type: string;
  readonly typeSource: string;
  readonly optional: boolean;
  readonly list: boolean;
  readonly attributes: readonly Attribute[];
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type Column = Mutable<DraftColumn>;

const isDoc = ({ kind }: Token) => kind === TokenKind.Doc;
export const withoutDocs = (tokens: readonly Token[]) =>
  tokens.filter((token) => !isDoc(token));
export const docsOf = (tokens: readonly Token[]) =>
  tokens.filter(isDoc).map(({ value }) => value);

/** `이름 타입? @속성 …` 한 줄 */
function fieldOf(head: readonly Token[], text: string): Field | null {
  const [name, type, ...rest] = head;
  if (name?.kind !== TokenKind.Word || type?.kind !== TokenKind.Word) {
    return null;
  }
  const firstAttribute = rest.findIndex((token) => isMark(token, Mark.At));
  const marks = firstAttribute === -1 ? rest : rest.slice(0, firstAttribute);
  const attributes = attributesOf(rest.slice(marks.length));
  const known = marks.every(
    (token, index) =>
      type.value === UNSUPPORTED ||
      isMark(token, OPTIONAL) ||
      isMark(token, Mark.OpenList) ||
      (index > 0 && isMark(token, Mark.CloseList)),
  );
  return attributes && known
    ? {
        head,
        name,
        type: type.value,
        typeSource: sourceOf(text, [type, ...marks]),
        optional: isMark(marks.at(-1), OPTIONAL),
        list: isMark(marks[0], Mark.OpenList),
        attributes,
      }
    : null;
}

const attributeOf = (field: Field, name: string) =>
  field.attributes.find((each) => each.name === name);

/** `model 이름 { … }` 하나를 읽는다 */
export class PrismaModelReader {
  private readonly columns: Column[] = [];
  private readonly relations: RelationField[] = [];
  private readonly uniqueSets: string[][] = [];
  private name: string;

  constructor(
    private readonly log: IssueLog,
    private readonly names: PrismaNames,
    private readonly key: string,
  ) {
    this.name = key;
  }

  read(statement: Statement, docs: readonly string[]): PrismaModel {
    let pending: string[] = [];
    // `@@id([a])`는 필드보다 앞에 올 수도 있어 필드를 다 읽은 뒤에 읽는다
    const modelAttributes: (readonly Token[])[] = [];
    for (const { head, body } of statement.body ?? []) {
      const tokens = withoutDocs(head);
      const comment = [...pending, ...docsOf(head)];
      if (tokens.length === 0) {
        pending = comment;
        continue;
      }
      pending = [];
      if (body) {
        this.log.unread(tokens);
      } else if (isMark(tokens[0], Mark.At)) {
        modelAttributes.push(tokens);
      } else {
        this.readLine(tokens, comment.join('\n'));
      }
    }
    for (const tokens of modelAttributes) {
      this.readModelAttribute(tokens);
    }
    return {
      table: {
        key: this.key,
        name: this.name,
        line: statement.head[0]?.line ?? 1,
        comment: docs.join('\n'),
        columns: this.columns,
      },
      relations: this.relations,
      uniqueSets: this.uniqueSets,
    };
  }

  private readLine(tokens: readonly Token[], comment: string): void {
    const field = fieldOf(tokens, this.log.text);
    if (!field) {
      this.log.unread(tokens);
    } else if (this.names.models.has(field.type)) {
      this.relations.push({
        line: tokens,
        model: this.key,
        target: field.type,
        list: field.list,
        relation: attributeOf(field, Attr.Relation),
      });
      if (comment !== '') {
        this.log.skipped(tokens, RELATION_COMMENT_SKIPPED);
      }
      this.noteSkipped(field);
    } else {
      this.readColumn(field, comment);
    }
  }

  private readModelAttribute(tokens: readonly Token[]): void {
    const attribute = attributesOf(tokens)?.[0];
    const names = fieldList(attribute, FIELDS);
    if (!attribute) {
      this.log.unread(tokens);
    } else if (attribute.name === Attr.ModelMap) {
      this.name = textArg(attribute, NAME) ?? this.name;
    } else if (attribute.name === Attr.ModelId) {
      this.readId(tokens, names);
    } else if (attribute.name === Attr.ModelUnique) {
      this.readUnique(tokens, names);
    } else {
      const message = `@${attribute.name} 은(는) 가져오지 않습니다`;
      this.log.skipped(tokens, message);
      return;
    }
    if (attribute) {
      this.noteArgs(tokens, attribute);
    }
  }

  private readId(tokens: readonly Token[], names: string[]): void {
    this.uniqueSets.push(names);
    const columns = this.columns.filter(({ key }) => names.includes(key));
    if (columns.length === 0 || columns.length !== names.length) {
      this.log.unread(tokens);
    }
    for (const column of columns) {
      column.pk = true;
    }
  }

  private readUnique(tokens: readonly Token[], names: string[]): void {
    this.uniqueSets.push(names);
    const column = this.columns.find(({ key }) => key === names[0]);
    if (names.length === 1 && column) {
      column.unique = true;
    } else {
      this.log.skipped(tokens, '여러 컬럼을 묶은 UNIQUE는 가져오지 않습니다');
    }
  }

  private readColumn(field: Field, comment: string): void {
    const dataType = this.typeOf(field);
    if (dataType === null) {
      this.log.unread(field.head);
      return;
    }
    const pk = attributeOf(field, Attr.Id) !== undefined;
    const unique = attributeOf(field, Attr.Unique) !== undefined;
    const key = field.name.value;
    if (pk || unique) {
      this.uniqueSets.push([key]);
    }
    this.columns.push({
      ...NEW_COLUMN,
      key,
      name: textArg(attributeOf(field, Attr.Map), NAME) ?? key,
      line: field.name.line,
      dataType,
      pk,
      unique,
      nullable: field.optional,
      defaultValue: this.defaultOf(attributeOf(field, Attr.Default)),
      comment,
    });
    this.noteSkipped(field);
  }

  private noteSkipped({ head, attributes }: Field): void {
    const known: readonly string[] = Object.values(Attr);
    for (const attribute of attributes) {
      const { name } = attribute;
      if (known.includes(name)) {
        this.noteArgs(head, attribute);
      } else if (!name.startsWith(NATIVE_PREFIX)) {
        this.log.skipped(head, `@${name} 은(는) 가져오지 않습니다`);
      }
    }
  }

  private noteArgs(head: readonly Token[], attribute: Attribute): void {
    for (const arg of ignoredArgs(attribute)) {
      const message = `@${attribute.name}의 ${arg} 은(는) 가져오지 않습니다`;
      this.log.skipped(head, message);
    }
  }

  /** `@db.VarChar(255)`가 있으면 그것, 없으면 기본 타입 · enum 이름 */
  private typeOf(field: Field): string | null {
    const { type, attributes, list } = field;
    const native = attributes.find(({ name }) =>
      name.startsWith(NATIVE_PREFIX),
    );
    const suffix = list ? ARRAY : '';
    if (native) {
      const name = native.name.slice(NATIVE_PREFIX.length);
      const size = sourceOf(this.log.text, native.args);
      const base =
        name === NATIVE_DOUBLE ? 'double precision' : name.toLowerCase();
      return `${base}${size === '' ? '' : `(${size})`}${suffix}`;
    }
    if (type === UNSUPPORTED) {
      return field.typeSource;
    }
    const known =
      SCALARS.get(type) ??
      (this.names.enums.has(type) ? toTableName(type) : null);
    return known === null ? null : `${known}${suffix}`;
  }

  private defaultOf(attribute: Attribute | undefined): string | null {
    if (!attribute) {
      return null;
    }
    const value = argOf(attribute, VALUE);
    const [only] = value;
    return value.length === 1 && only?.kind === TokenKind.Quoted
      ? toSqlText(only.value)
      : sourceOf(this.log.text, value);
  }
}
