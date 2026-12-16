export interface JsonInit {
  method?: string;
  body?: unknown;
}

/** 세션 쿠키를 싣고 JSON 본문으로 부른다 */
export function jsonRequest(
  url: string,
  cookie: string,
  init: JsonInit = {},
): Promise<Response> {
  return fetch(url, {
    method: init.method ?? 'GET',
    headers: { cookie, 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
