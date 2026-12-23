import type {
  QaBugEnvironment,
  QaBugKind,
  QaBugOwnerPart,
  QaBugRepro,
  QaBugSeverity,
  QaBugStatus,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const QA_BUG_KIND_LABEL: Record<QaBugKind, string> = {
  bug: '버그',
  improvement: '개선 제안',
  incident: '장애',
};

export const QA_BUG_MODAL_TITLE: Record<QaBugKind, string> = {
  bug: '버그 리포트',
  improvement: '개선 제안',
  incident: '장애 리포트',
};

export const QA_BUG_SEVERITY_LABEL: Record<QaBugSeverity, string> = {
  critical: 'Critical',
  major: 'Major',
  minor: 'Minor',
  improvement: 'Improvement',
};

export const QA_BUG_STATUS_LABEL: Record<QaBugStatus, string> = {
  drafting: '작성 중',
  needs_repro: '재현 필요',
  awaiting_fix: '수정 대기',
  fixing: '수정 중',
  awaiting_reverify: '재검증 대기',
  done: '완료',
  on_hold: '보류',
};

export const QA_BUG_ENV_LABEL: Record<QaBugEnvironment, string> = {
  dev: 'DEV',
  stg: 'STG',
  prod: 'PROD',
};

export const QA_BUG_PART_LABEL: Record<QaBugOwnerPart, string> = {
  frontend: '프론트',
  backend: '백엔드',
  infra: '인프라',
  design: '디자인',
  planning: '기획',
};

export const QA_BUG_REPRO_LABEL: Record<QaBugRepro, string> = {
  always: '항상 발생',
  intermittent: '간헐적',
  once: '단 1회',
};

export const QA_BUG_KIND_TONE: Record<QaBugKind, BadgeTone> = {
  bug: 'danger',
  improvement: 'info',
  incident: 'warning',
};

export const QA_BUG_SEVERITY_TONE: Record<QaBugSeverity, BadgeTone> = {
  critical: 'danger',
  major: 'warning',
  minor: 'neutral',
  improvement: 'info',
};

export const QA_BUG_STATUS_TONE: Record<QaBugStatus, BadgeTone> = {
  drafting: 'neutral',
  needs_repro: 'warning',
  awaiting_fix: 'warning',
  fixing: 'info',
  awaiting_reverify: 'review',
  done: 'success',
  on_hold: 'review',
};

export const QA_BUG_UNASSIGNED = '지정 안 됨';
export const QA_BUG_REOPENED = '재오픈';
