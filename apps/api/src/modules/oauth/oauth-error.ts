import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';

export type OAuthErrorCode =
  | 'invalid_request'
  | 'invalid_client'
  | 'invalid_grant'
  | 'unauthorized_client'
  | 'unsupported_grant_type'
  | 'invalid_scope'
  | 'invalid_redirect_uri'
  | 'invalid_client_metadata'
  | 'temporarily_unavailable';

export interface NoStoreResponse {
  setHeader(name: string, value: string): unknown;
}

interface OAuthHttpResponse extends NoStoreResponse {
  status(code: number): OAuthHttpResponse;
  json(body: unknown): void;
}

export function setNoStoreHeaders(res: NoStoreResponse): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
}

/** RFC 6749 OAuth 프로토콜 에러 */
export class OAuthProtocolError extends Error {
  readonly code: OAuthErrorCode;
  readonly status: number;

  constructor(
    code: OAuthErrorCode,
    description: string,
    status: number = HttpStatus.BAD_REQUEST,
  ) {
    super(description);
    this.name = 'OAuthProtocolError';
    this.code = code;
    this.status = status;
  }
}

@Catch(OAuthProtocolError)
export class OAuthErrorFilter implements ExceptionFilter {
  catch(exception: OAuthProtocolError, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<OAuthHttpResponse>();
    setNoStoreHeaders(res);
    res.status(exception.status).json({
      error: exception.code,
      error_description: exception.message,
    });
  }
}
