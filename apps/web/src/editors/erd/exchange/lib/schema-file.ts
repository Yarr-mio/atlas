import type { ErdImportFile } from '@/editors/erd/exchange/lib/import-draft';
import { ReadTooLongError } from '@/editors/erd/exchange/lib/issue-log';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';
import { NUL } from '@/editors/erd/exchange/lib/tokens';

/** 스키마 파일 하나 최대 크기 1MB. 고를 때 막는다 */
export const SCHEMA_FILE_MAX_BYTES = 1_048_576;
export const SCHEMA_TOO_LARGE_MESSAGE =
  '스키마 파일은 1MB까지 가져올 수 있습니다.';
export const UNKNOWN_SCHEMA_MESSAGE =
  'DBML(.dbml)이나 Prisma schema(.prisma) 파일을 골라 주세요.';
export const NOT_UTF8_MESSAGE =
  'UTF-8로 저장한 파일만 가져올 수 있습니다. 파일의 인코딩을 UTF-8로 바꿔 저장한 뒤 다시 골라 주세요.';
export const READ_TOO_LONG_MESSAGE =
  '파일을 읽는 데 너무 오래 걸려 그만두었습니다. 파일을 나눠 다시 골라 주세요.';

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

/** UTF-8 글. 다른 인코딩(UTF-16 · CP949)이면 글자가 깨지므로 null */
async function utf8Text(file: File): Promise<string | null> {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const text = decoder.decode(await file.arrayBuffer());
    // BOM 없는 UTF-16의 영문은 UTF-8로도 읽히지만 글자 사이마다 NUL이 낀다
    return text[0] === NUL || text[1] === NUL ? null : text;
  } catch {
    return null;
  }
}

/** 읽은 파일. 읽지 못했으면 까닭 */
export type SchemaRead =
  | { readonly schema: PickedSchema; readonly problem?: undefined }
  | { readonly schema: null; readonly problem: string };

const failed = (problem: string): SchemaRead => ({ schema: null, problem });

/** schemaFileProblem을 통과한 파일을 읽는다 */
export async function readSchemaFile(file: File): Promise<SchemaRead> {
  const parser = parserOf(file);
  if (!parser) {
    return failed(UNKNOWN_SCHEMA_MESSAGE);
  }
  const text = await utf8Text(file);
  if (text === null) {
    return failed(NOT_UTF8_MESSAGE);
  }
  try {
    return { schema: { fileName: file.name, ...parser.parse(text) } };
  } catch (error) {
    if (error instanceof ReadTooLongError) {
      return failed(READ_TOO_LONG_MESSAGE);
    }
    throw error;
  }
}
