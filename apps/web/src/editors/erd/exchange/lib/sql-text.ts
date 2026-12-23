const QUOTE = /'/g;
const QUOTED = /^'((?:[^']|'')*)'$/;
const DOUBLED_QUOTE = /''/g;

/** 기본값 칸은 SQL 식이다. 글이면 작은따옴표로 감싼다 */
export const toSqlText = (text: string) => `'${text.replace(QUOTE, "''")}'`;

/** SQL 글이면 따옴표를 벗긴 글, 아니면(숫자 · 함수) null */
export const fromSqlText = (sql: string): string | null =>
  QUOTED.exec(sql)?.[1]?.replace(DOUBLED_QUOTE, "'") ?? null;
