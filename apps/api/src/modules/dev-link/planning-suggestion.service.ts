import { Inject, Injectable } from '@nestjs/common';
import {
  DevLinkItemKind,
  issueKey,
  LinkKind,
  type PlanningSuggestionList,
  type PlanningSuggestionQuery,
  PlanningSuggestionReasonKind,
  type ProjectParam,
} from '@polaris/schema';
import { DevBranchService } from '@/modules/dev-doc/dev-branch.service.ts';
import { branchNotFound } from '@/modules/dev-doc/dev-doc-errors.ts';
import {
  type DevDocContext,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  matchedWords,
  mergeSuggestions,
  type SuggestionEvidence,
  titleWords,
} from '@/modules/dev-link/planning-suggestion.ts';
import { issueNumbersIn } from '@/modules/issue/issue-branch-link.ts';
import {
  TARGET_SELECT,
  type TargetRow,
  toTarget,
} from '@/modules/link-target/link-target.service.ts';

const INSENSITIVE = 'insensitive' as const;
const Reason = PlanningSuggestionReasonKind.enum;

type Context = Pick<DevDocContext, 'tenant' | 'project'>;

/** 문서가 들어갈 폴더. 아직 없는 폴더면 id가 null */
interface Folder {
  id: string | null;
  name: string;
}

/** 살아 있는 이 프로젝트의 FR · 화면만 제안한다(CD-4) */
function suggestible(projectId: string) {
  return {
    deleted: false,
    kind: { in: DevLinkItemKind.options },
    document: { projectId, deletedAt: null },
  };
}

function evidenceOf(
  row: TargetRow | null,
  reason:
    | { kind: typeof Reason.branch_issue; issueKey: string }
    | { kind: typeof Reason.folder_docs; devDocId: string }
    | { kind: typeof Reason.title; words: number },
): SuggestionEvidence[] {
  const target = row && toTarget(row);
  return target ? [{ target, ...reason }] : [];
}

/**
 * 새 개발 문서에 이을 기획 FR · 화면 후보(D-17). 제안일 뿐 아무것도 잇지 않는다.
 * 웹의 새 문서 창과 MCP create_dev_doc(W14)이 함께 쓴다
 */
@Injectable()
export class PlanningSuggestionService {
  private readonly scope: DevDocScope;
  private readonly branches: DevBranchService;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(DevBranchService) branches: DevBranchService,
  ) {
    this.scope = scope;
    this.branches = branches;
  }

  async suggest(
    userId: string,
    params: ProjectParam,
    query: PlanningSuggestionQuery,
  ): Promise<PlanningSuggestionList> {
    const context = await this.scope.resolve(userId, params);
    const folder = await this.folderFor(context, query);
    const evidence = await Promise.all([
      this.fromBranchIssues(context, folder.name),
      this.fromFolderDocs(context, folder.id),
      this.fromTitle(context, query.title ?? ''),
    ]);
    return { items: mergeSuggestions(evidence.flat()) };
  }

  private async folderFor(
    { tenant, project }: Context,
    { branchId, branchName = '', repositoryId }: PlanningSuggestionQuery,
  ): Promise<Folder> {
    if (branchId === undefined) {
      const target = { name: branchName, repositoryId };
      const { row } = await this.branches.lookup(tenant, project.id, target);
      return { id: row?.id ?? null, name: row?.name ?? branchName };
    }
    const folder = await tenant.devBranch.findFirst({
      where: { id: branchId, projectId: project.id },
      select: { id: true, name: true },
    });
    if (!folder) {
      throw branchNotFound();
    }
    return folder;
  }

  /** ① 브랜치 이름의 이슈 키(I-6) → 그 이슈에 연결된 항목 */
  private async fromBranchIssues(
    { tenant, project }: Context,
    branchName: string,
  ): Promise<SuggestionEvidence[]> {
    const numbers = issueNumbersIn(project.key, branchName);
    if (numbers.length === 0) {
      return [];
    }
    const links = await tenant.issueLink.findMany({
      where: {
        issue: {
          projectId: project.id,
          number: { in: numbers },
          deletedAt: null,
        },
        anchor: suggestible(project.id),
      },
      orderBy: { id: 'asc' },
      select: {
        issue: { select: { number: true } },
        anchor: { select: TARGET_SELECT },
      },
    });
    return links.flatMap(({ issue, anchor }) =>
      evidenceOf(anchor, {
        kind: Reason.branch_issue,
        issueKey: issueKey(project.key, issue.number),
      }),
    );
  }

  /** ② 같은 폴더의 살아 있는 문서로 이어진 항목 */
  private async fromFolderDocs(
    { tenant, project }: Context,
    branchId: string | null,
  ): Promise<SuggestionEvidence[]> {
    if (branchId === null) {
      return [];
    }
    const links = await tenant.link.findMany({
      where: {
        kind: LinkKind.enum.trace,
        target: { devDoc: { branchId, deletedAt: null } },
        source: suggestible(project.id),
      },
      orderBy: { id: 'asc' },
      select: {
        targetDevDocId: true,
        source: { select: TARGET_SELECT },
      },
    });
    return links.flatMap(({ targetDevDocId, source }) =>
      targetDevDocId === null
        ? []
        : evidenceOf(source, {
            kind: Reason.folder_docs,
            devDocId: targetDevDocId,
          }),
    );
  }

  /** ③ 제목의 낱말이 이름에 들어 있는 항목 */
  private async fromTitle(
    { tenant, project }: Context,
    title: string,
  ): Promise<SuggestionEvidence[]> {
    const words = titleWords(title);
    if (words.length === 0) {
      return [];
    }
    const rows = await tenant.anchor.findMany({
      where: {
        ...suggestible(project.id),
        OR: words.map((word) => ({
          label: { contains: word, mode: INSENSITIVE },
        })),
      },
      orderBy: [{ code: { sort: 'asc', nulls: 'last' } }, { label: 'asc' }],
      select: TARGET_SELECT,
    });
    return rows.flatMap((row) => {
      const matched = matchedWords(row.label, words);
      return matched === 0
        ? []
        : evidenceOf(row, { kind: Reason.title, words: matched });
    });
  }
}
