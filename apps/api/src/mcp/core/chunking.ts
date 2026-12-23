/** 응답 한 청크 기본/최대 글자 수(~20,000 토큰) */
export const MCP_MAX_CHUNK_CHARS = 40_000;
/** 응답 한 청크 최소 글자 수 */
export const MCP_MIN_CHUNK_CHARS = 1_000;
const HALF_DIVISOR = 2;

export interface MarkdownChunk {
  content: string;
  offset: number;
  length: number;
  totalChars: number;
  truncated: boolean;
  nextOffset: number | null;
}

function clampOffset(offset: number | undefined, totalChars: number): number {
  if (offset === undefined || !Number.isFinite(offset)) {
    return 0;
  }
  return Math.max(0, Math.min(Math.floor(offset), totalChars));
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) {
    return MCP_MAX_CHUNK_CHARS;
  }
  return Math.max(
    MCP_MIN_CHUNK_CHARS,
    Math.min(Math.floor(limit), MCP_MAX_CHUNK_CHARS),
  );
}

/** 대용량 Markdown을 줄바꿈 경계 우선으로 분할한다 */
export function sliceMarkdownChunk(
  markdown: string,
  offset?: number,
  limit?: number,
): MarkdownChunk {
  const totalChars = markdown.length;
  const start = clampOffset(offset, totalChars);
  const maxLen = clampLimit(limit);
  let end = Math.min(start + maxLen, totalChars);

  if (end < totalChars) {
    const halfway = start + Math.floor(maxLen / HALF_DIVISOR);
    const newlineIdx = markdown.lastIndexOf('\n', end - 1);
    if (newlineIdx >= halfway) {
      end = newlineIdx + 1;
    }
  }

  const content = markdown.slice(start, end);
  const truncated = end < totalChars;
  return {
    content,
    offset: start,
    length: content.length,
    totalChars,
    truncated,
    nextOffset: truncated ? end : null,
  };
}
