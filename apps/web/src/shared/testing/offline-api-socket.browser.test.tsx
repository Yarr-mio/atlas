import { describe, expect, inject, it } from 'vitest';
import { collabUrl } from '@/shared/collab/collab-session';

describe('브라우저 테스트 웹소켓 (offline-api-socket)', () => {
  it('기본 collab 주소(같은 출처 /api)는 실제 소켓을 열지 않는다', () => {
    const socket = new WebSocket(collabUrl());

    expect(socket).not.toBeInstanceOf(WebSocket);
    expect(socket.readyState).toBe(WebSocket.CONNECTING);
  });

  it('collab 테스트 서버 주소는 실제 소켓으로 연다', () => {
    const socket = new WebSocket(inject('collabUrl'));

    expect(socket).toBeInstanceOf(WebSocket);
    socket.close();
  });
});
