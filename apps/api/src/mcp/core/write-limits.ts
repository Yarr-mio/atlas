import { z } from 'zod';

/** 도구 호출 하나에 담는 글자 수 상한. 읽기 한 번(40,000자)의 다섯 배다 */
export const MCP_WRITE_TEXT_MAX = 200_000;

export const WRITE_TOO_LONG = `한 번에 ${MCP_WRITE_TEXT_MAX.toLocaleString('en-US')}자까지 쓸 수 있습니다. 나누어 보내세요.`;

/** 절 제목 하나의 글자 수 상한 */
export const MCP_SECTION_TITLE_MAX = 1_000;

/** 문서 본문처럼 길이 제한이 따로 없는 글 */
export const WriteText = z.string().max(MCP_WRITE_TEXT_MAX, WRITE_TOO_LONG);

/** 여러 칸으로 나뉜 입력은 모두 합쳐 센다. `refine(fitsWriteLimit, WRITE_TOO_LONG)`로 쓴다 */
export function fitsWriteLimit(value: unknown): boolean {
  return JSON.stringify(value).length <= MCP_WRITE_TEXT_MAX;
}
