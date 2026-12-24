import { type PrdElement, type PrdNode, PrdNodeType } from './prd.ts';
import type {
  QaIncidentSectionKey,
  QaIncidentType,
} from './qa-incident-fields.ts';

const N = PrdNodeType.enum;
const SUBHEADING_LEVEL = 3;
const DATE_HINT = 'YYYY-MM-DD';
const TIME_HINT = 'HH:MM';
const PERSON_HINT = 'OOO';

/** 빈 문단의 회색 안내를 담는 속성 이름, 글자가 아니라 내보내기에서 빠짐 */
export const QA_INCIDENT_PLACEHOLDER = 'placeholder';

/** 표 칸, 글자는 그대로 채우고 hint는 회색 안내 */
type Cell = string | { readonly hint: string };

const text = (value: string): PrdNode => ({ type: 'text', text: value });
const strong = (value: string): PrdNode => ({
  type: 'text',
  text: value,
  marks: { strong: {} },
});
const hint = (value: string): Cell => ({ hint: value });

function element(type: PrdNodeType, content: PrdNode[]): PrdElement {
  return { type, content };
}

/** placeholder가 있으면 입력 전까지 회색 안내를 보이는 문단 */
function paragraph(content: PrdNode[], placeholder?: string): PrdElement {
  return {
    ...element(N.paragraph, content),
    ...(placeholder === undefined
      ? {}
      : { attrs: { [QA_INCIDENT_PLACEHOLDER]: placeholder } }),
  };
}

/** 굵은 이름 뒤에 내용을 적는 목록 항목 */
function field(label: string, placeholder?: string, children: PrdNode[] = []) {
  return element(N.list_item, [
    paragraph([strong(label), text(' ')], placeholder),
    ...children,
  ]);
}

function blank(placeholder: string): PrdElement {
  return paragraph([], placeholder);
}

function blankItem(placeholder: string): PrdElement {
  return element(N.list_item, [blank(placeholder)]);
}

function bullets(...items: PrdNode[]): PrdElement {
  return element(N.bullet_list, items);
}

function subheading(value: string): PrdElement {
  return {
    ...element(N.heading, [text(value)]),
    attrs: { level: SUBHEADING_LEVEL },
  };
}

function cellBody(cell: Cell): PrdElement {
  if (typeof cell !== 'string') {
    return blank(cell.hint);
  }
  return paragraph(cell === '' ? [] : [text(cell)]);
}

function row(type: PrdNodeType, cells: readonly Cell[]): PrdElement {
  return element(
    N.table_row,
    cells.map((cell) => element(type, [cellBody(cell)])),
  );
}

function table(
  head: readonly string[],
  ...rows: readonly (readonly Cell[])[]
): PrdElement {
  return element(N.table, [
    row(N.table_header, head),
    ...rows.map((cells) => row(N.table_cell, cells)),
  ]);
}

export type QaIncidentTemplate = Readonly<
  Partial<Record<QaIncidentSectionKey, readonly PrdNode[]>>
>;

const REPORT: QaIncidentTemplate = {
  summary: [
    bullets(
      field('한 줄 요약:', '언제, 무엇이, 얼마나 멈췄는지와 핵심 원인'),
      field('장애 증상:'),
      field(
        '영향 범위:',
        '대상 서비스·노드·사용자 그룹, 실패 건수/오류율, 고객 문의 수, 개인정보 유출 여부',
      ),
    ),
  ],
  timeline: [
    table(
      ['시각', '내용', '구분/비고'],
      [
        hint(TIME_HINT),
        hint('예: 배포 완료 / 알람 발생 / 롤백 / 복구 선언'),
        hint('감지·판단·복구 구간 기록'),
      ],
    ),
  ],
  cause: [
    bullets(
      field('초기 진단:'),
      field('근본 원인(5 Whys):', undefined, [
        bullets(
          ...['Why 1: ', 'Why 2: ', 'Why 3: '].map((why) =>
            element(N.list_item, [paragraph([text(why)])]),
          ),
        ),
      ]),
      field('증빙 로그·지표:', '로그 경로, 에러 코드, 모니터링 링크/캡처'),
    ),
  ],
  action: [bullets(field('임시 조치 / 우회:'), field('근본 조치 / 검증:'))],
  prevention: [
    table(
      [
        '구분',
        '대책(무엇을·어떻게)',
        '겨냥하는 원인',
        '담당자',
        '완료 기한',
        '확인 기준',
      ],
      ['단기', '', '', '', hint(DATE_HINT), ''],
      ['중장기', '', '', '', hint(DATE_HINT), ''],
    ),
  ],
  request: [
    bullets(
      field('승인/검토 요청:', '비용 승인, 이행 점검일 등'),
      field('첨부 자료:'),
    ),
  ],
};

const RETROSPECTIVE_REVIEW: readonly PrdNode[] = [
  subheading('잘된 점 (What went well)'),
  blank('장애 인지나 복구 속도를 높인 긍정적 요인 (계속 유지할 것)'),
  bullets(
    blankItem('예: 5분 만에 슬랙 알람이 울려 고객 문의 전에 먼저 인지함'),
    blankItem('예: 롤백 스크립트가 자동화되어 있어 3분 내 복구됨'),
  ),
  subheading('아쉬운 점 (What went wrong)'),
  blank('대응을 지연시켰거나 혼선을 준 요인 (개선이 필요한 것)'),
  bullets(
    blankItem(
      '예: 에러 로그에 상세 원인이 남지 않아 DB까지 직접 접속해 확인함',
    ),
    blankItem('예: 장애 전파 채널이 분산되어 같은 질문을 여러 번 답변함'),
  ),
  subheading('운이 좋았던 점 (Where we got lucky)'),
  blank('방어 체계가 없었지만 우연히 피해가 커지지 않은 부분 (잠재적 리스크)'),
  bullets(
    blankItem('예: 점심시간 직전이라 결제 트래픽이 평소의 30% 수준이었음'),
    blankItem('예: 담당 엔지니어가 마침 슬랙을 보고 있어 즉시 대응함'),
  ),
];

const RETROSPECTIVE_PREVENTION: readonly PrdNode[] = [
  blank('추상적 다짐은 제외하고, 시스템으로 강제할 수 있는 작업만 등록'),
  table(
    [
      '우선순위',
      '개선 과제 (구체적 실행 내용)',
      '유형',
      '담당자',
      '목표 기한',
      '티켓 링크',
    ],
    [
      'P0 (긴급)',
      hint('예: 배포 파이프라인에 카나리 배포 및 자동 롤백 조건 추가'),
      hint('예방'),
      hint(PERSON_HINT),
      hint(DATE_HINT),
      hint('#123'),
    ],
    [
      'P1 (중요)',
      hint('예: DB 커넥션 점유율 80% 초과 시 PagerDuty 알람 설정'),
      hint('탐지'),
      hint(PERSON_HINT),
      hint(DATE_HINT),
      hint('#124'),
    ],
    [
      'P2 (보완)',
      hint('예: 장애 대응 런북(Runbook) 내 트러블슈팅 가이드 업데이트'),
      hint('완화'),
      hint(PERSON_HINT),
      hint(DATE_HINT),
      hint('#125'),
    ],
  ),
];

const RETROSPECTIVE: QaIncidentTemplate = {
  summary: [
    bullets(
      field(
        '무슨 일이 있었나:',
        '배경 지식이 없는 동료도 이해할 수 있게 3줄 이내 요약',
      ),
      field('사용자 영향:', '영향받은 기능, 실패 건수/비율, CS 인입 건수 등'),
    ),
  ],
  timeline: [
    blank('로그, 슬랙 대화, 배포 기록 등 확인된 사실만 시간순으로 기록'),
    table(
      ['시각', '구분', '주요 이벤트 및 판단 근거'],
      [
        hint(TIME_HINT),
        '원인 발생',
        hint('예: v1.2.4 배포 완료 / 트래픽 급증 시작'),
      ],
      [
        hint(TIME_HINT),
        '장애 인지',
        hint('예: 슬랙 에러 알람 수신 / CS팀 문의 전달'),
      ],
      [hint(TIME_HINT), '원인 파악', hint('예: DB 커넥션 풀 고갈 확인')],
      [hint(TIME_HINT), '조치 실행', hint('예: 이전 버전 롤백 시작')],
      [
        hint(TIME_HINT),
        '복구 완료',
        hint('예: 에러율 정상화 확인 및 상황 종료'),
      ],
    ),
  ],
  cause: [
    blank('사람의 행동에서 멈추지 않고 시스템적 원인까지 분석'),
    bullets(
      field('현상:'),
      field('Why 1:'),
      field('Why 2:'),
      field('Why 3:'),
      field('Why 4:'),
      field('Why 5 (근본 원인):'),
    ),
  ],
  review: RETROSPECTIVE_REVIEW,
  prevention: RETROSPECTIVE_PREVENTION,
};

/** 새 장애 리포트의 타입별 절 본문 */
export const QA_INCIDENT_TEMPLATE: Readonly<
  Record<QaIncidentType, QaIncidentTemplate>
> = {
  report: REPORT,
  retrospective: RETROSPECTIVE,
};
