import { Logger } from '@nestjs/common';
import { DevDocFreeProperties } from '@polaris/schema';

const logger = new Logger('DevDocFreeProperties');
const EMPTY: DevDocFreeProperties = { status: null, tags: [] };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 저장된 칸이 읽은 값과 다르면(형식이 틀려 기본값으로 바뀌었으면) 깨진 값이다 */
function isBroken(
  raw: Record<string, unknown>,
  parsed: DevDocFreeProperties,
): boolean {
  const statusBroken = raw.status !== undefined && raw.status !== parsed.status;
  const tagsBroken =
    raw.tags !== undefined &&
    JSON.stringify(raw.tags) !== JSON.stringify(parsed.tags);
  return statusBroken || tagsBroken;
}

/**
 * dev_doc.properties(jsonb, D-3)를 읽는다. 형식이 틀린 칸은 기본값(상태 없음 · 태그 없음)으로 읽어 한 문서가 깨져도
 * 트리 · 속성 패널이 열린다(W11 결정 2). 깨진 값을 읽었다는 것은 문서 id만 남긴다
 */
export function readFreeProperties(
  devDocId: string,
  raw: unknown,
): DevDocFreeProperties {
  const value = raw ?? {};
  const result = isPlainObject(value)
    ? DevDocFreeProperties.safeParse(value)
    : null;
  if (!result?.success) {
    logger.warn({ devDocId }, '깨진 자유 속성을 기본값으로 읽음');
    return EMPTY;
  }
  if (isBroken(value as Record<string, unknown>, result.data)) {
    logger.warn({ devDocId }, '깨진 자유 속성을 기본값으로 읽음');
  }
  return result.data;
}
