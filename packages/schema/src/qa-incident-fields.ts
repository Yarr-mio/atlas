import { z } from 'zod';

/** 화면 문구 장애 보고서, 장애 회고 보고서 */
export const QaIncidentType = z.enum(['report', 'retrospective']);
export type QaIncidentType = z.infer<typeof QaIncidentType>;

export const QA_INCIDENT_TYPE_LABEL: Readonly<Record<QaIncidentType, string>> =
  {
    report: '장애 보고서',
    retrospective: '장애 회고 보고서',
  };

export const QaIncidentInfoKey = z.enum([
  'doc_number',
  'author',
  // 결재/공유 칸이 있던 때 만든 문서의 값, 화면과 파일에는 표시하지 않음
  'approval',
  'assignee',
  'system',
  'grade',
  'status',
  'period',
  'channel',
  'held_on',
  'related',
  'mttd',
  'mttr',
  'related_bugs',
]);
export type QaIncidentInfoKey = z.infer<typeof QaIncidentInfoKey>;

export const QaIncidentSectionKey = z.enum([
  'summary',
  'timeline',
  'cause',
  'action',
  'prevention',
  'request',
  'review',
]);
export type QaIncidentSectionKey = z.infer<typeof QaIncidentSectionKey>;

export interface QaIncidentChoice {
  readonly key: string;
  readonly label: string;
}

/** 숫자만 쳐도 맞춰지는 칸의 형식, 시작과 복구 시각 또는 일시 뒤에 글 */
export type QaIncidentTimeFormat = 'period' | 'datetime';

export interface QaIncidentInfoField {
  readonly key: QaIncidentInfoKey;
  readonly label: string;
  /** 빈 칸의 회색 안내, 저장과 내보내기 제외 */
  readonly placeholder?: string;
  /** 체크박스로 고르는 칸의 보기 */
  readonly choices?: readonly QaIncidentChoice[];
  /** 보기를 여러 개 고를 수 있는 칸, 없으면 하나만 */
  readonly multiple?: true;
  readonly time?: QaIncidentTimeFormat;
  /** 문서와 브랜치를 연결할 수 있는 칸 */
  readonly links?: true;
  /** 버그 리포트를 연결하는 칸, 글 입력 없음 */
  readonly bugs?: true;
}

/** 두 타입 모두 문서 정보의 마지막 칸 */
const RELATED_BUGS: QaIncidentInfoField = {
  key: 'related_bugs',
  label: '관련 버그 리포트',
  bugs: true,
};

/** 타입별 문서 정보 칸, 배열 순서가 화면 순서 */
export const QA_INCIDENT_INFO: Readonly<
  Record<QaIncidentType, readonly QaIncidentInfoField[]>
> = {
  report: [
    { key: 'doc_number', label: '문서번호 / 장애번호' },
    {
      key: 'author',
      label: '작성일 / 작성자',
      placeholder: 'YYYY-MM-DD / OOO (장애 리드: OOO)',
    },
    {
      key: 'assignee',
      label: '담당자',
      placeholder: '장애를 해결한 담당자, @로 멘션',
    },
    { key: 'system', label: '대상 시스템·서비스' },
    {
      key: 'grade',
      label: '장애 등급',
      choices: [
        { key: 'grade_1', label: '1등급(전체 중단)' },
        { key: 'grade_2', label: '2등급(주요 기능)' },
        { key: 'grade_3', label: '3등급(일부 기능)' },
        { key: 'grade_4', label: '4등급(경미)' },
      ],
    },
    {
      key: 'status',
      label: '처리 상태',
      choices: [
        { key: 'resolved', label: '해결' },
        { key: 'workaround', label: '임시조치' },
        { key: 'unresolved', label: '미해결' },
      ],
    },
    {
      key: 'period',
      label: '발생 ~ 복구 시각',
      time: 'period',
      placeholder: 'YYYY-MM-DD HH:MM ~ HH:MM (총 OO분)',
    },
    {
      key: 'channel',
      label: '감지 채널',
      multiple: true,
      choices: [
        { key: 'monitoring', label: '모니터링 알람' },
        { key: 'customer', label: '고객 문의' },
        { key: 'internal', label: '내부 제보' },
      ],
    },
    RELATED_BUGS,
  ],
  retrospective: [
    {
      key: 'held_on',
      label: '회고 일시 / 참석자',
      time: 'datetime',
      placeholder: 'YYYY-MM-DD HH:MM / OOO, OOO, OOO (진행자: OOO)',
    },
    {
      key: 'related',
      label: '관련 장애 티켓 / 보고서',
      links: true,
      placeholder: '링크 첨부',
    },
    {
      key: 'period',
      label: '장애 발생 ~ 복구',
      time: 'period',
      placeholder: 'YYYY-MM-DD HH:MM ~ HH:MM (총 OO분)',
    },
    {
      key: 'mttd',
      label: '핵심 지표: 인지 시간(MTTD)',
      placeholder: '발생 후 OO분 (알람 vs 고객 제보)',
    },
    {
      key: 'mttr',
      label: '핵심 지표: 대응·복구 시간(MTTR)',
      placeholder: '인지 후 OO분',
    },
    RELATED_BUGS,
  ],
};

export interface QaIncidentSectionField {
  readonly key: QaIncidentSectionKey;
  readonly title: string;
}

/** 타입별 절, 배열 순서가 절 번호 */
export const QA_INCIDENT_SECTIONS: Readonly<
  Record<QaIncidentType, readonly QaIncidentSectionField[]>
> = {
  report: [
    { key: 'summary', title: '요약 및 영향 범위' },
    { key: 'timeline', title: '타임라인 (분 단위)' },
    { key: 'cause', title: '원인 분석' },
    { key: 'action', title: '조치 내역' },
    { key: 'prevention', title: '재발 방지 대책 (액션 아이템)' },
    { key: 'request', title: '결정 요청 및 첨부' },
  ],
  retrospective: [
    { key: 'summary', title: '장애 요약 (Executive Summary)' },
    { key: 'timeline', title: '상세 타임라인 (사실 중심 기록)' },
    { key: 'cause', title: '근본 원인 분석 (5 Whys)' },
    { key: 'review', title: '회고: 잘된 점 / 아쉬운 점 / 운이 좋았던 점' },
    { key: 'prevention', title: '재발 방지 액션 아이템 (Action Items)' },
  ],
};

const CHOICE_SEPARATOR = ',';

/** 체크박스 칸의 저장 값에서 고른 보기 key, 여러 개는 쉼표로 저장 */
export function qaIncidentChosen(value: string | undefined): string[] {
  return (value ?? '').split(CHOICE_SEPARATOR).filter((key) => key !== '');
}

/** 보기를 누른 뒤의 저장 값, 고른 보기를 다시 누르면 해제 */
export function toggledQaIncidentChoice(
  { choices = [], multiple }: QaIncidentInfoField,
  value: string | undefined,
  choice: string,
): string {
  const chosen = qaIncidentChosen(value);
  if (chosen.includes(choice)) {
    return chosen.filter((key) => key !== choice).join(CHOICE_SEPARATOR);
  }
  const next = multiple ? [...chosen, choice] : [choice];
  return choices
    .map(({ key }) => key)
    .filter((key) => next.includes(key))
    .join(CHOICE_SEPARATOR);
}
