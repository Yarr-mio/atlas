/** 연결이 이만큼 넘게 끊기면 토스트를 띄운다(LB-6) */
export const DISCONNECT_NOTICE_DELAY_MS = 2000;

export const NOTICE_COPY = {
  disconnected:
    '연결이 끊겼습니다. 지금 편집하는 내용은 아직 저장되지 않았습니다. 이 화면을 닫으면 사라집니다.',
  storeRejected:
    '변경을 저장하지 못했습니다. 마지막 편집을 되돌리면 다시 저장됩니다.',
} as const;
