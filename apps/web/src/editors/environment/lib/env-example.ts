import type { EnvVarView } from '@polaris/doc-model';

export const ENV_EXAMPLE_FILE = '.env.example';

const LINE = '\n';
const LINE_BREAKS = /\r\n|\r|\n/;
const LINE_BREAKS_ALL = /\r\n|\r|\n/g;
const ESCAPED_LINE = '\\n';
const OPTIONAL_NOTE = '필수 아님';
/** 따옴표 없이 써도 그대로 읽히는 값 */
const PLAIN_VALUE = /^[\w./:@%+,=~?&-]*$/;
const SINGLE_QUOTE = "'";
const DOUBLE_QUOTES = /"/g;
const BLOCK_BREAK = '\n\n';

type EnvLine = Pick<
  EnvVarView,
  'name' | 'description' | 'required' | 'secret' | 'example'
>;

const isMultiline = (value: string) => LINE_BREAKS.test(value);

function quoted(value: string): string {
  if (PLAIN_VALUE.test(value)) {
    return value;
  }
  if (!value.includes(SINGLE_QUOTE) && !isMultiline(value)) {
    return `'${value}'`;
  }
  const escaped = value
    .replace(DOUBLE_QUOTES, '\\"')
    .replace(LINE_BREAKS_ALL, ESCAPED_LINE);
  return `"${escaped}"`;
}

function commentsOf({ description, required }: EnvLine): string[] {
  const text = description.trim();
  return [
    ...(text === '' ? [] : text.split(LINE_BREAKS)),
    ...(required ? [] : [OPTIONAL_NOTE]),
  ].map((line) => `# ${line}`);
}

function blockOf(envVar: EnvLine): string {
  const value = envVar.secret ? '' : quoted(envVar.example);
  return [...commentsOf(envVar), `${envVar.name}=${value}`].join(LINE);
}

/** 변수 목록 → `.env.example` 글. 설명은 주석으로, 비밀 변수는 빈 값으로 쓴다 */
export function envExample(envVars: readonly EnvLine[]): string {
  return envVars.map(blockOf).join(BLOCK_BREAK) + LINE;
}

/** 변수가 쓰는 레포 별칭들, 처음 나온 순서 */
export function repoAliasesOf(
  envVars: readonly Pick<EnvVarView, 'repoAlias'>[],
): string[] {
  const aliases = envVars.flatMap(({ repoAlias }) => repoAlias ?? []);
  return [...new Set(aliases)];
}
