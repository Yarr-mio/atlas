import { IaLinkDirection, IaNodeKind } from '@polaris/schema';

/** 구분 이름(IA-3) */
export const IA_KIND_LABEL: Readonly<Record<IaNodeKind, string>> = {
  service: '서비스',
  main_menu: '주요 메뉴',
  sub_group: '하위 그룹',
  detail: '세부 항목',
  external: '외부 연동',
};

const IA_NODE_CLASS = 'border-border bg-surface text-text';
const IA_EXTERNAL_NODE_CLASS =
  'border-dashed border-border-strong bg-surface text-text-secondary';

/** 항목 모양(IA-3): 구분과 상관없이 흰 상자, 외부 연동만 점선. 구분은 오른쪽 패널에서 보인다 */
export const iaNodeClass = (kind: IaNodeKind): string =>
  kind === IaNodeKind.enum.external ? IA_EXTERNAL_NODE_CLASS : IA_NODE_CLASS;

export const IA_KIND_OPTIONS = IaNodeKind.options.map((value) => ({
  value,
  label: IA_KIND_LABEL[value],
}));

export const IA_DIRECTION_LABEL: Readonly<Record<IaLinkDirection, string>> = {
  one_way: '단방향 →',
  two_way: '양방향 ↔',
};

export const IA_DIRECTION_OPTIONS = IaLinkDirection.options.map((value) => ({
  value,
  label: IA_DIRECTION_LABEL[value],
}));
