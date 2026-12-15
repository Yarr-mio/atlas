import { IaLinkDirection, IaNodeKind } from '@polaris/schema';

/** 구분 이름(IA-3) */
export const IA_KIND_LABEL: Readonly<Record<IaNodeKind, string>> = {
  service: '서비스',
  main_menu: '주요 메뉴',
  sub_group: '하위 그룹',
  detail: '세부 항목',
  external: '외부 연동',
};

/** 구분별 모양(IA+3): 서비스 검정 · 주요 메뉴 빨강 · 하위 그룹 회색 · 세부 항목 흰 상자 · 외부 연동 점선 */
export const IA_KIND_CLASS: Readonly<Record<IaNodeKind, string>> = {
  service: 'border-surface-inverse bg-surface-inverse text-text-inverse',
  main_menu: 'border-danger bg-danger text-text-inverse',
  sub_group: 'border-border bg-surface-muted text-text',
  detail: 'border-border bg-surface text-text',
  external: 'border-dashed border-border-strong bg-surface text-text-secondary',
};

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
