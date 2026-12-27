import {
  QA_BUG_URGENT_LABEL,
  QaBugChangeField,
  type QaBugChangeField as ChangeField,
  QaBugKind,
  QaBugSeverity,
} from '@polaris/schema';
import type {
  QaBugEnvironment,
  QaBugOwnerPart,
  QaBugRepro,
  QaBugStatus,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

/** 목록과 상세에서 초안을 열지 못했을 때의 기본 안내 */
export const QA_BUG_DRAFT_READ_FAILED = '초안을 불러오지 못했습니다.';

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

/** 종류별로 고를 수 있는 심각도, 개선 제안 전용 Improvement */
export function bugSeverityOptions(kind: QaBugKind) {
  return QaBugSeverity.options
    .filter(
      (value) =>
        (value === QaBugSeverity.enum.improvement) ===
        (kind === QaBugKind.enum.improvement),
    )
    .map((value) => ({ value, label: QA_BUG_SEVERITY_LABEL[value] }));
}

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

export const QA_BUG_CHANGE_LABEL: Record<ChangeField, string> = {
  title: '제목',
  feature_area: '기능 영역',
  severity: '심각도',
  urgent: '긴급 표시',
  environment: '발생 환경',
  owner_part: '담당 파트',
  device_info: '기기 정보',
  repro: '재현 빈도',
  repro_steps: '재현 절차',
  expected_result: '기대 결과',
  actual_result: '실제 결과',
  current_ui: '기존 UI · 기능',
  expected_after: '개선 후 기대 결과',
  wanted_change: '개선 원하는 내용',
  request_reason: '요청 사유',
  keep_impact: '기존 유지 시 영향',
  symptom: '증상',
  impact_scope: '영향 범위',
  follow_up: '후속 절차',
  urgent_action: '긴급 조치',
  root_action: '근본 조치',
  links: '연결',
  attachments: '첨부',
};

const CHANGE_VALUE_LABEL: Partial<
  Record<ChangeField, Readonly<Record<string, string>>>
> = {
  [QaBugChangeField.enum.severity]: QA_BUG_SEVERITY_LABEL,
  [QaBugChangeField.enum.urgent]: { urgent: QA_BUG_URGENT_LABEL },
  [QaBugChangeField.enum.environment]: QA_BUG_ENV_LABEL,
  [QaBugChangeField.enum.owner_part]: QA_BUG_PART_LABEL,
  [QaBugChangeField.enum.repro]: QA_BUG_REPRO_LABEL,
};

/** 기록에 남은 값의 화면 문구, 비어 있으면 없음 */
export function bugChangeValue(
  field: ChangeField,
  value: string | null,
): string {
  return value === null
    ? '없음'
    : (CHANGE_VALUE_LABEL[field]?.[value] ?? value);
}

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

/** 수정 기록 칸 이름, 개선 제안과 장애는 전용 이름 */
export const QA_BUG_FIX_LABEL: Record<
  QaBugKind,
  { action: string; extra: string }
> = {
  bug: { action: '조치', extra: '추가 조치' },
  improvement: { action: '내용', extra: '유지' },
  incident: { action: '근본 조치', extra: '추가 조치' },
};

export const QA_BUG_UNASSIGNED = '지정 안 됨';
export const QA_BUG_REOPENED = '재오픈';
