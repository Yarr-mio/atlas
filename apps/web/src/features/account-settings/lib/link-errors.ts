import type { LoginRejection } from '@polaris/schema';

/** 연결이 막힌 이유 → 로그인 방법 탭 안내 (AC-3 · AC-4) */
export const LINK_ERROR_MESSAGE: Record<LoginRejection, string> = {
  identity_taken:
    '이 로그인 수단은 이미 다른 계정에 연결돼 있어 연결하지 않았습니다.',
  verified_email_required:
    '그 로그인 수단에 인증된 이메일이 없어 연결하지 않았습니다.',
  email_taken: '연결하지 못했습니다. 다시 시도해 주세요.',
  invite_required: '연결하지 못했습니다. 다시 시도해 주세요.',
  invite_email_mismatch: '연결하지 못했습니다. 다시 시도해 주세요.',
};
