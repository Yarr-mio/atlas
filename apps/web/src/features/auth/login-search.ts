export interface LoginSearch {
  notice?: boolean;
}

const NOTICE_FLAG = '1';

/** /login 검색 값. notice=1이면 막힌 로그인 안내를 읽는다 */
export function parseLoginSearch(search: Record<string, unknown>): LoginSearch {
  const flag = search['notice'];
  return flag === true || flag === 1 || flag === NOTICE_FLAG
    ? { notice: true }
    : {};
}
