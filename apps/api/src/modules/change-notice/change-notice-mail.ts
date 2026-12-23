import {
  AnchorKind,
  ChangeNoticeEvent,
  PLANNING_KIND_LABEL,
  versionName,
} from '@polaris/schema';
import type { PlanChangeTarget } from '@/modules/change-notice/plan-change-target.ts';
import type { InboxMailContent } from '@/modules/inbox-mail/inbox-mail-templates.ts';

const PRODUCT = '[Polaris Atlas]';
const NO_NAME = '이름 없음';
const APPROVED = '승인됨';
const NOT_APPROVED = '승인 전';
const SOMEONE = '팀원';

/** 알림에 담기는 항목은 FR과 화면뿐이다 */
const ITEM_KIND_LABEL: Partial<Record<AnchorKind, string>> = {
  [AnchorKind.enum.requirement]: '요구사항',
  [AnchorKind.enum.screen]: '화면',
};

export interface ChangeNoticeMailInput {
  target: PlanChangeTarget;
  /** 태그 · 복원한 사람, 일정 영향이면 응답한 사람 */
  actorName: string | null;
  /** 버전 창 주소 */
  url: string;
}

/** 웹의 버전 창(C13). 여기서 버전 비교(C15-2)와 받은 사람의 응답을 연다 */
export function versionsUrl(
  appOrigin: string,
  ws: string,
  { projectKey, documentKind }: PlanChangeTarget,
): string {
  return `${appOrigin}/w/${ws}/p/${projectKey}/planning/${documentKind}?versions=true`;
}

function documentName({ projectKey, documentKind }: PlanChangeTarget): string {
  return `${projectKey} ${PLANNING_KIND_LABEL[documentKind]}`;
}

/** 칸이 있을 때만 한 줄 */
function field(name: string, value: string | null): string[] {
  return value ? [`${name}: ${value}`] : [];
}

/** "- 요구사항 FR-01 공고 저장 · POST /saves": 뒤에 이은 엔드포인트 · 테이블(CD-21) */
function itemLines({ items }: PlanChangeTarget): string[] {
  return items.map(({ kind, code, label, contracts }) =>
    [
      ['-', ITEM_KIND_LABEL[kind], code, label || NO_NAME]
        .filter(Boolean)
        .join(' '),
      ...contracts.map((contract) => contract.label),
    ].join(' · '),
  );
}

/** "v1.0.3 → v1.0.2". 앞 버전이 없으면 새 번호만 */
function versionChange({ fromLabel, label }: PlanChangeTarget): string {
  return fromLabel === null
    ? versionName(label)
    : `${versionName(fromLabel)} → ${versionName(label)}`;
}

function headline(target: PlanChangeTarget): string {
  return target.event === ChangeNoticeEvent.enum.restore
    ? `${versionChange(target)}로 되돌림`
    : `새 버전 ${versionName(target.label)}`;
}

/**
 * 기획 변경 메일(CD-22). 글 메일만 보내므로 사용자가 쓴 글은 HTML로 해석되지 않는다.
 * 복원은 변경 노트 대신 복원 사유를 싣는다
 */
export function planChangeMail({
  target,
  actorName,
  url,
}: ChangeNoticeMailInput): InboxMailContent {
  const restored = target.event === ChangeNoticeEvent.enum.restore;
  return {
    subject: `${PRODUCT} ${documentName(target)} · ${headline(target)}`,
    text: [
      `${documentName(target)}이(가) 바뀌었습니다. 맡은 항목을 확인해 주세요.`,
      '',
      restored ? headline(target) : `버전: ${versionChange(target)}`,
      `승인: ${target.approved ? APPROVED : NOT_APPROVED}`,
      `${restored ? '되돌린' : '태그한'} 사람: ${actorName ?? SOMEONE}`,
      ...(restored
        ? field('복원 사유', target.restoreReason)
        : [
            ...field('무엇을 바꿨나', target.changeSummary),
            ...field('왜 바꿨나', target.changeReason),
          ]),
      '',
      '바뀐 항목:',
      ...itemLines(target),
      '',
      '버전 비교:',
      url,
      '',
      'Polaris Atlas의 "나에게 온 요청"에서 확인함을 눌러 주세요.',
    ].join('\n'),
  };
}

/** 일정 영향 메일(CD-24): 응답한 사람 · 버전 · 항목 · 메모를 기획 담당에게 */
export function scheduleImpactMail({
  target,
  actorName,
  url,
}: ChangeNoticeMailInput): InboxMailContent {
  return {
    subject: `${PRODUCT} ${documentName(target)} ${versionName(target.label)} · 일정 영향 있음`,
    text: [
      `${documentName(target)}의 변경이 일정에 영향을 준다는 응답이 왔습니다.`,
      '',
      `응답한 사람: ${actorName ?? SOMEONE}`,
      `버전: ${versionName(target.label)}`,
      ...field('메모', target.response.scheduleImpactNote),
      '',
      '항목:',
      ...itemLines(target),
      '',
      '받은 사람의 응답:',
      url,
    ].join('\n'),
  };
}
