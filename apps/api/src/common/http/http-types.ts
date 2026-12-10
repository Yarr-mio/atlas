/** express 타입 없이 쓰는 최소 요청 · 응답 모양 */
export interface HttpRequest {
  headers: Record<string, string | string[] | undefined>;
  /** 요청한 쪽 IP (express req.ip) */
  ip?: string;
}

export interface CookieOptions {
  httpOnly: boolean;
  sameSite: 'lax';
  secure: boolean;
  path: string;
  maxAge?: number;
}

export interface CookieResponse {
  cookie(name: string, value: string, options: CookieOptions): unknown;
  clearCookie(name: string, options: CookieOptions): unknown;
}

export function headerOf(request: HttpRequest, name: string): string | null {
  const value = request.headers[name];
  return typeof value === 'string' ? value : null;
}
