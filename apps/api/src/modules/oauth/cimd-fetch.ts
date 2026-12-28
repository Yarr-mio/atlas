import type { IncomingMessage } from 'node:http';
import { request } from 'node:https';
import type { LookupFunction } from 'node:net';
import { Readable } from 'node:stream';
import type { DnsAddress } from '@/modules/oauth/cimd-net.ts';

const CIMD_HEADERS = {
  accept: 'application/json',
  'user-agent': 'polaris-atlas',
} as const;

export interface CimdFetchOptions {
  /** 공인 주소인지 검사를 마친 IP. 앞에서부터 연결해 본다 */
  addresses: readonly DnsAddress[];
  signal: AbortSignal;
}

export type CimdFetcher = (
  url: string,
  options: CimdFetchOptions,
) => Promise<Response>;

/** 이름을 다시 조회하면 검사한 것과 다른 주소가 나올 수 있어, 검사한 주소만 돌려준다 */
function lookupOnly(addresses: readonly DnsAddress[]): LookupFunction {
  return (_hostname, options, callback) => {
    const [first] = addresses;
    if (options.all || !first) {
      callback(null, [...addresses]);
      return;
    }
    callback(null, first.address, first.family);
  };
}

function toResponse(message: IncomingMessage): Response {
  const headers = new Headers();
  const length = message.headers['content-length'];
  if (length) {
    headers.set('content-length', length);
  }
  return new Response(Readable.toWeb(message) as ReadableStream<Uint8Array>, {
    status: message.statusCode,
    headers,
  });
}

/**
 * 검사한 주소로만 연결하는 GET. TLS 인증서는 원래 이름으로 확인하고 리다이렉트는 따라가지 않는다.
 * 본문을 끝까지 읽지 않으면 연결이 남으므로, 부르는 쪽은 다 쓴 뒤 signal을 중단한다
 */
export const fetchPinned: CimdFetcher = (url, { addresses, signal }) =>
  new Promise((resolve, reject) => {
    const outgoing = request(
      new URL(url),
      {
        agent: false,
        headers: CIMD_HEADERS,
        lookup: lookupOnly(addresses),
        signal,
      },
      (message) => {
        try {
          resolve(toResponse(message));
        } catch (error) {
          message.destroy();
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      },
    );
    outgoing.on('error', reject);
    // 101 응답처럼 오류 없이 연결만 닫히는 경우도 끝낸다. 응답을 받은 뒤라면 아무 일도 없다
    outgoing.on('close', () => {
      reject(new Error('응답을 받기 전에 연결이 닫혔습니다.'));
    });
    outgoing.end();
  });
