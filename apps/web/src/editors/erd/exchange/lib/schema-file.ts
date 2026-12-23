import type { ErdImportFile } from '@/editors/erd/exchange/lib/import-draft';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';

/** 스키마 파일 하나 최대 크기 1MB. 고를 때 막는다 */
export const SCHEMA_FILE_MAX_BYTES = 1_048_576;
export const SCHEMA_TOO_LARGE_MESSAGE =
  '스키마 파일은 1MB까지 가져올 수 있습니다.';
export const UNKNOWN_SCHEMA_MESSAGE =
  'DBML(.dbml)이나 Prisma schema(.prisma) 파일을 골라 주세요.';

const PARSERS = [
  { extension: '.dbml', parse: parseDbml },
  { extension: '.prisma', parse: parsePrisma },
] as const;

export const SCHEMA_ACCEPT = PARSERS.map(({ extension }) => extension).join();

export interface PickedSchema extends ErdImportFile {
  readonly fileName: string;
}

/** 가져올 수 없는 파일이면 까닭 */
export function schemaFileProblem(file: File): string | null {
  if (file.size > SCHEMA_FILE_MAX_BYTES) {
    return SCHEMA_TOO_LARGE_MESSAGE;
  }
  return parserOf(file) ? null : UNKNOWN_SCHEMA_MESSAGE;
}

const parserOf = ({ name }: File) =>
  PARSERS.find(({ extension }) => name.toLowerCase().endsWith(extension));

export async function readSchemaFile(file: File): Promise<PickedSchema | null> {
  const parser = parserOf(file);
  return parser
    ? { fileName: file.name, ...parser.parse(await file.text()) }
    : null;
}
