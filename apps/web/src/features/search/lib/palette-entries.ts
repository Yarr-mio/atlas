import {
  PLANNING_KIND_LABEL,
  type PlanningKind,
  type SearchHit,
  SearchHitType,
  type SearchResult,
} from '@polaris/schema';
import type { LinkProps } from '@tanstack/react-router';
import { ANCHOR_KIND_LABEL } from '@/editors/links';
import { EntryKindLabel, SectionLabel } from '@/features/search/lib/labels';
import type { RecentDocument } from '@/features/search/lib/recent-documents';

/** 이미 있는 이동 · 만들기 명령만 건다(이슈 범위: 새 명령 추가 없음) */
export const PaletteCommand = {
  Projects: 'projects',
  NewProject: 'new-project',
} as const;
export type PaletteCommand =
  (typeof PaletteCommand)[keyof typeof PaletteCommand];

const COMMAND_TITLE: Readonly<Record<PaletteCommand, string>> = {
  projects: '프로젝트 이동…',
  'new-project': '새 프로젝트 만들기',
};

const COMMAND_LINK: Readonly<
  Record<PaletteCommand, (ws: string) => LinkProps>
> = {
  projects: (ws) => ({ to: '/w/$ws/projects', params: { ws } }),
  'new-project': (ws) => ({ to: '/w/$ws/projects/new', params: { ws } }),
};

export type EntryIcon =
  { planning: PlanningKind } | { command: PaletteCommand } | { devDoc: true };

export interface PaletteEntry {
  id: string;
  icon: EntryIcon;
  title: string;
  meta?: string;
  kind: string;
  link: LinkProps;
}

export interface PaletteSection {
  id: string;
  label: string;
  entries: PaletteEntry[];
  /** "결과 N개 더 보기"로 펼칠 수 있는 남은 항목 */
  more: PaletteEntry[];
}

/** "다른 프로젝트" 묶음은 처음 이만큼만 보이고 나머지는 더 보기(B03) */
export const OTHERS_PREVIEW = 2;

function planningLink(
  ws: string,
  projectKey: string,
  kind: PlanningKind,
  anchor?: string,
): LinkProps {
  return {
    to: '/w/$ws/p/$projectKey/planning/$kind',
    params: { ws, projectKey, kind },
    search: anchor === undefined ? {} : { anchor },
  };
}

function section(
  id: string,
  label: string,
  entries: PaletteEntry[],
  preview = entries.length,
): PaletteSection {
  return {
    id,
    label,
    entries: entries.slice(0, preview),
    more: entries.slice(preview),
  };
}

function devDocLink(
  ws: string,
  projectKey: string,
  devDocId: string,
): LinkProps {
  return {
    to: '/w/$ws/p/$projectKey/docs/$devDocId',
    params: { ws, projectKey, devDocId },
  };
}

type PlanningHit = Exclude<SearchHit, { type: 'dev_doc' }>;
type DevDocHit = Extract<SearchHit, { type: 'dev_doc' }>;

function hitTitle(hit: PlanningHit): string {
  const documentLabel = PLANNING_KIND_LABEL[hit.documentKind];
  if (hit.type === SearchHitType.enum.document) {
    return documentLabel;
  }
  const name = [hit.code, hit.label].filter(Boolean).join(' ');
  return `${documentLabel} · ${name}`;
}

function kindLabel(kind: string, hit: SearchHit, other: boolean): string {
  return other ? `${hit.project.key} · ${kind}` : kind;
}

/** 개발 문서 줄: 제목, 옆에 파일명 */
function devDocEntry(ws: string, hit: DevDocHit, other: boolean): PaletteEntry {
  return {
    id: `dev-doc:${hit.devDocId}`,
    icon: { devDoc: true },
    title: hit.title,
    meta: hit.fileName,
    kind: kindLabel(EntryKindLabel.DevDoc, hit, other),
    link: devDocLink(ws, hit.project.key, hit.devDocId),
  };
}

function hitEntry(ws: string, hit: SearchHit, other: boolean): PaletteEntry {
  if (hit.type === SearchHitType.enum.dev_doc) {
    return devDocEntry(ws, hit, other);
  }
  const isItem = hit.type === SearchHitType.enum.item;
  const kind = isItem ? EntryKindLabel.Item : EntryKindLabel.Document;
  return {
    id: isItem ? `item:${hit.itemKey}` : `document:${hit.documentId}`,
    icon: { planning: hit.documentKind },
    title: hitTitle(hit),
    meta: isItem ? ANCHOR_KIND_LABEL[hit.anchorKind] : undefined,
    kind: kindLabel(kind, hit, other),
    link: planningLink(
      ws,
      hit.project.key,
      hit.documentKind,
      isItem ? hit.itemKey : undefined,
    ),
  };
}

function commandEntries(ws: string, query: string): PaletteEntry[] {
  const needle = query.trim().toLocaleLowerCase();
  return Object.values(PaletteCommand)
    .filter((command) =>
      COMMAND_TITLE[command].toLocaleLowerCase().includes(needle),
    )
    .map((command) => ({
      id: `command:${command}`,
      icon: { command },
      title: COMMAND_TITLE[command],
      kind: EntryKindLabel.Command,
      link: COMMAND_LINK[command](ws),
    }));
}

function nonEmpty(sections: PaletteSection[]): PaletteSection[] {
  return sections.filter((item) => item.entries.length > 0);
}

/** 입력 전(B02): 최근 연 문서 + 명령 */
export function idleSections(
  ws: string,
  recent: readonly RecentDocument[],
): PaletteSection[] {
  const recentEntries = recent.map((doc) => ({
    id: `recent:${doc.projectKey}:${doc.kind}`,
    icon: { planning: doc.kind },
    title: PLANNING_KIND_LABEL[doc.kind],
    meta: doc.projectKey,
    kind: EntryKindLabel.Document,
    link: planningLink(doc.ws, doc.projectKey, doc.kind),
  }));
  return nonEmpty([
    section('recent', SectionLabel.Recent, recentEntries),
    section('commands', SectionLabel.Commands, commandEntries(ws, '')),
  ]);
}

/** 입력 후(B03): 지금 프로젝트 → 다른 프로젝트(처음 2개 + 더 보기) → 이름이 맞는 명령 */
export function resultSections(
  ws: string,
  projectKey: string | undefined,
  query: string,
  result: SearchResult,
): PaletteSection[] {
  return nonEmpty([
    section(
      'current',
      `${projectKey ?? ''} · ${SectionLabel.CurrentSuffix}`,
      result.current.map((hit) => hitEntry(ws, hit, false)),
    ),
    section(
      'others',
      SectionLabel.Others,
      result.others.map((hit) => hitEntry(ws, hit, true)),
      OTHERS_PREVIEW,
    ),
    section('commands', SectionLabel.Commands, commandEntries(ws, query)),
  ]);
}

/** 검색 요청이 실패했을 때: 결과 없이 이름이 맞는 명령만 */
export function failedSections(ws: string, query: string): PaletteSection[] {
  return nonEmpty([
    section('commands', SectionLabel.Commands, commandEntries(ws, query)),
  ]);
}

/** 검색 결과가 하나도 없을 때(B04). 명령만 맞은 경우도 결과 없음으로 본다 */
export function hasSearchHits(result: SearchResult): boolean {
  return result.current.length > 0 || result.others.length > 0;
}
