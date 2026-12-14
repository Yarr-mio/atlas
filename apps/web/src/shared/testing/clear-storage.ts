import { beforeEach } from 'vitest';

/** 브라우저 저장소(마지막 프로젝트 기억 등)가 다음 테스트로 넘어가지 않게 한다 */
beforeEach(() => {
  localStorage.clear();
});
