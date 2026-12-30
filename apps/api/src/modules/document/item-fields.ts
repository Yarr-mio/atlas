import {
  FLOW_STEP_LABEL,
  SCREEN_NODE_LABEL,
  SCREEN_STATE_KIND_LABEL,
} from '@polaris/doc-model';
import {
  type AcceptanceFields,
  type FeatureSpecFields,
  FlowItemType,
  IaItemType,
  type IaLinkDirection,
  type IaNodeKind,
  PolicyItemType,
  PRD_COLUMN_LABELS,
  PRD_TABLE_COLUMNS,
  PRD_TABLE_ROW_TYPE,
  PrdTableKey,
  SCREEN_DESCRIPTION_TYPE,
  ScreenClickAction,
  ScreenNodeType,
  ScreenSpecType,
} from '@polaris/schema';

export interface ItemField {
  readonly label: string;
  /** 사람이 적는 내용인지. 나머지는 위치 · 모양 · 종류 같은 속성이다 */
  readonly isContent?: true;
  /** 정해진 값의 이름 */
  readonly names?: Readonly<Record<string, string>>;
  /** 다른 항목의 id를 담는 칸 */
  readonly isRef?: true;
  /** null이 빈 칸이 아니라 뜻이 있는 값일 때의 이름 */
  readonly nullName?: string;
}
export type ItemFieldTable = Readonly<Record<string, ItemField>>;

const content = (label: string): ItemField => ({ label, isContent: true });
const property = (label: string): ItemField => ({ label });
const choice = (
  label: string,
  names: Readonly<Record<string, string>>,
): ItemField => ({ label, names });
const ref = (label: string): ItemField => ({ label, isRef: true });
const parentRef: ItemField = { ...ref('상위'), nullName: '최상위' };

const contents = <K extends string>(labels: Readonly<Record<K, string>>) =>
  Object.fromEntries(
    Object.entries<string>(labels).map(([key, label]) => [key, content(label)]),
  );

const IA_KIND_LABEL: Readonly<Record<IaNodeKind, string>> = {
  service: '서비스',
  main_menu: '주요 메뉴',
  sub_group: '하위 그룹',
  detail: '세부 항목',
  external: '외부 연동',
};

const IA_DIRECTION_LABEL: Readonly<Record<IaLinkDirection, string>> = {
  one_way: '단방향',
  two_way: '양방향',
};

const FEATURE_LABEL: Readonly<Record<keyof FeatureSpecFields, string>> = {
  name: '기능 이름',
  condition: '실행 조건',
  trigger: '트리거',
  action: '동작',
  result: '결과',
  exception: '예외',
  description: '설명',
  problem: '해결할 문제',
  basis: '근거 또는 가정',
  related: '관련 문서 · 항목',
};

const ACCEPTANCE_LABEL: Readonly<Record<keyof AcceptanceFields, string>> = {
  condition: '조건',
  action: '행동',
  expected: '기대 결과',
};

const PRD_ROWS = Object.fromEntries(
  PrdTableKey.options.map((table) => [
    PRD_TABLE_ROW_TYPE[table],
    Object.fromEntries(
      PRD_TABLE_COLUMNS[table].map((column) => [
        column,
        content(PRD_COLUMN_LABELS[column]),
      ]),
    ),
  ]),
);

const FLOW_TEXT: ItemFieldTable = { text: content('텍스트') };

/** 캔버스 노드 공통 칸. 종류마다 없는 칸은 문서 모델이 막는다 */
const SCREEN_NODE: ItemFieldTable = {
  type: choice('종류', SCREEN_NODE_LABEL),
  name: property('이름'),
  text: content('텍스트'),
  screenId: content('화면 ID'),
  screenPath: content('화면 경로'),
  asset: content('이미지'),
  clickAction: {
    label: '클릭 동작',
    isContent: true,
    names: {
      [ScreenClickAction.enum.navigate]: '화면 이동',
      [ScreenClickAction.enum.back]: '뒤로 가기',
    },
  },
  clickTarget: { label: '이동할 화면', isContent: true, isRef: true },
  start: content('시작 화면'),
  parent: parentRef,
  x: property('X'),
  y: property('Y'),
  width: property('너비'),
  height: property('높이'),
  points: property('선이 지나는 점'),
  font: property('글꼴'),
  fontWeight: property('글자 굵기'),
  fontSize: property('글자 크기'),
  lineHeight: property('줄 높이'),
  letterSpacing: property('자간'),
  textColor: property('글자색'),
  textAlign: property('글자 정렬'),
  fill: property('채우기'),
  opacity: property('불투명도'),
  cornerRadius: property('모서리 반경'),
  strokeColor: property('선 색'),
  strokeWidth: property('선 두께'),
  strokeStyle: property('선 모양'),
  imageCategory: property('이미지 분류'),
};

/**
 * 기획 문서 항목 종류 → 칸 이름과 내용 · 속성 구분. 여기 없는 칸(순서 · 삭제 표시 등)은 속성으로 본다.
 * 정책 행의 셀(`cell:<열 id>`)은 열마다 이름이 달라 item-field-changes가 따로 읽는다
 */
export const ITEM_FIELDS: Readonly<Record<string, ItemFieldTable>> = {
  ...PRD_ROWS,
  [IaItemType.enum.ia_node]: {
    title: content('이름'),
    kind: choice('구분', IA_KIND_LABEL),
    parent: parentRef,
  },
  [IaItemType.enum.ia_link]: {
    title: content('이름'),
    direction: choice('방향', IA_DIRECTION_LABEL),
    from: ref('출발'),
    to: ref('도착'),
  },
  [PolicyItemType.enum.policy_table]: { title: content('표 이름') },
  [PolicyItemType.enum.policy_column]: { title: content('열 이름') },
  [PolicyItemType.enum.policy_relation]: {
    title: content('이름'),
    from: ref('출발'),
    to: ref('도착'),
  },
  [FlowItemType.enum.flow]: contents({
    title: '이름',
    purpose: '목적',
    role: '역할',
    startCondition: '시작 조건',
  }),
  [FlowItemType.enum.flow_step]: {
    title: content('이름'),
    stepType: choice('단계 유형', FLOW_STEP_LABEL),
  },
  [FlowItemType.enum.flow_edge]: {
    title: content('텍스트'),
    from: ref('출발'),
    to: ref('도착'),
  },
  [FlowItemType.enum.flow_text]: FLOW_TEXT,
  [FlowItemType.enum.flow_memo]: FLOW_TEXT,
  [SCREEN_DESCRIPTION_TYPE]: contents({ title: '제목', body: '내용' }),
  [ScreenSpecType.enum.screen_state]: {
    name: content('이름'),
    kind: choice('종류', SCREEN_STATE_KIND_LABEL),
  },
  [ScreenSpecType.enum.feature_spec]: contents(FEATURE_LABEL),
  [ScreenSpecType.enum.acceptance_criterion]: contents(ACCEPTANCE_LABEL),
  ...Object.fromEntries(
    ScreenNodeType.options.map((type) => [type, SCREEN_NODE]),
  ),
};
