import {
  type ErdColumnView,
  erdColumnName,
  type ErdTableView,
  type ErdView,
} from '@polaris/doc-model';
import { ErdCardinality } from '@polaris/schema';
import { fromSqlText } from '@/editors/erd/exchange/lib/sql-text';

/** 따옴표 없이 쓸 수 있는 타입: `uuid` · `varchar(255)` · `text[]` */
const PLAIN_TYPE = /^\w+(\([\w, ]*\))?(\[\d*\])*$/;
const PLAIN_DEFAULT = /^(-?\d+(\.\d+)?|true|false|null)$/i;
const SPECIAL = /[\\'"\n\t]/g;
const ESCAPES: Readonly<Record<string, string>> = { '\n': '\\n', '\t': '\\t' };

const OPERATOR: Readonly<Record<ErdCardinality, string>> = {
  one_to_one: '-',
  one_to_many: '<',
  many_to_many: '<>',
};

const escaped = (text: string) =>
  text.replace(SPECIAL, (char) => ESCAPES[char] ?? `\\${char}`);
const quoted = (text: string) => `'${escaped(text)}'`;

const typeText = (type: string) =>
  PLAIN_TYPE.test(type) ? type : `"${escaped(type)}"`;

const BACKTICK = /`/g;

function defaultText(sql: string): string {
  if (PLAIN_DEFAULT.test(sql)) {
    return sql;
  }
  const text = fromSqlText(sql);
  return text === null ? `\`${sql.replace(BACKTICK, '\\`')}\`` : quoted(text);
}

/** DBML은 적지 않으면 NULL을 받고 PK는 받지 않는다. 그와 다를 때만 적는다 */
function nullText({ pk, nullable }: ErdColumnView): string[] {
  if (pk) {
    return nullable ? ['null'] : [];
  }
  return nullable ? [] : ['not null'];
}

function columnLine(column: ErdColumnView): string {
  const { name, dataType, pk, unique, defaultValue, comment } = column;
  const settings = [
    ...(pk ? ['pk'] : []),
    ...nullText(column),
    ...(unique ? ['unique'] : []),
    ...(defaultValue === null ? [] : [`default: ${defaultText(defaultValue)}`]),
    ...(comment === '' ? [] : [`note: ${quoted(comment)}`]),
  ];
  const suffix = settings.length === 0 ? '' : ` [${settings.join(', ')}]`;
  return `  ${name} ${typeText(dataType)}${suffix}`;
}

function tableText({ name, comment, columns }: ErdTableView): string {
  const note = comment === '' ? [] : ['', `  Note: ${quoted(comment)}`];
  return [`Table ${name} {`, ...columns.map(columnLine), ...note, '}'].join(
    '\n',
  );
}

const DELETE_SPACES = /_/g;

/** ERD → DBML. 다시 가져오면 같은 ERD가 된다. 캔버스 자리는 담지 않는다 */
export function writeDbml({ tables, relations }: ErdView): string {
  const names = new Map(
    tables.flatMap((table) =>
      table.columns.map(
        ({ id, name }) => [id, erdColumnName(table.name, name)] as const,
      ),
    ),
  );
  const refs = relations.map(({ from, to, cardinality, onDelete }) => {
    const rule =
      onDelete === null
        ? ''
        : ` [delete: ${onDelete.replace(DELETE_SPACES, ' ')}]`;
    return `Ref: ${names.get(from) ?? ''} ${OPERATOR[cardinality]} ${names.get(to) ?? ''}${rule}`;
  });
  return `${[...tables.map(tableText), refs.join('\n')].filter(Boolean).join('\n\n')}\n`;
}
