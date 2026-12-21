import type { DevDocStatus } from '@polaris/schema';

/** 문서 상태 화면 이름(D-3) */
export const DEV_DOC_STATUS_LABEL: Readonly<Record<DevDocStatus, string>> = {
  todo: '할 일',
  in_progress: '진행 중',
  done: '완료',
};
