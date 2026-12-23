import type {
  ErdImportColumn,
  ErdImportRelation,
  ErdImportSource,
  ErdImportTable,
} from '@polaris/doc-model';
import { ColumnCells, ErdCardinality, TableCells } from '@polaris/schema';
import type { ImportIssue } from '@/editors/erd/exchange/lib/import-issue';
import { toColumnName, toTableName } from '@/editors/erd/exchange/lib/names';

export interface ErdImportFile {
  readonly source: ErdImportSource;
  /** 줄 순서 */
  readonly issues: readonly ImportIssue[];
}

export interface DraftColumn extends ErdImportColumn {
  /** 파일 안에서 관계가 가리키는 이름 */
  readonly key: string;
  readonly line: number;
}

export interface DraftTable {
  readonly key: string;
  readonly name: string;
  readonly line: number;
  readonly comment: string;
  readonly columns: readonly DraftColumn[];
}

export interface DraftRelation extends ErdImportRelation {
  readonly line: number;
}

/** 파서가 만든 것. 이름은 아직 파일 그대로다 */
export interface ImportDraft {
  readonly tables: readonly DraftTable[];
  readonly relations: readonly DraftRelation[];
  readonly issues: readonly ImportIssue[];
}

export const NEW_COLUMN = {
  dataType: 'text',
  pk: false,
  nullable: false,
  unique: false,
  defaultValue: null,
  comment: '',
} as const satisfies Omit<ErdImportColumn, 'name'>;

const CellsOfColumn = ColumnCells.omit({ parent: true });
const RELATION_ENDS_MISSING = '관계의 테이블이나 컬럼을 찾지 못했습니다';

/** 옮긴 테이블. byKey는 파일 안 컬럼 이름 → 컬럼 */
interface PlacedTable {
  readonly table: ErdImportTable;
  readonly byKey: ReadonlyMap<string, ErdImportColumn>;
}

class DraftReader {
  readonly issues: ImportIssue[];
  readonly placed = new Map<string, PlacedTable>();
  private readonly names = new Set<string>();

  constructor(private readonly draft: ImportDraft) {
    this.issues = [...draft.issues];
  }

  read(): ErdImportFile {
    for (const table of this.draft.tables) {
      this.addTable(table);
    }
    const relations = this.relations();
    return {
      source: {
        tables: [...this.placed.values()].map(({ table }) => table),
        relations,
        partial: this.issues.some(({ unread }) => unread),
      },
      issues: this.issues.sort((a, b) => a.line - b.line),
    };
  }

  private report(line: number, message: string, unread = true): void {
    this.issues.push({ line, message, unread });
  }

  private addTable({ key, name, line, comment, columns }: DraftTable): void {
    const cells = TableCells.safeParse({ name: toTableName(name), comment });
    if (!cells.success) {
      this.report(
        line,
        `테이블로 쓸 수 없는 이름이거나 주석이 깁니다: ${name}`,
      );
      return;
    }
    const renamed = cells.data.name;
    if (this.names.has(renamed) || this.placed.has(key)) {
      this.report(line, `같은 이름의 테이블이 또 있습니다: ${renamed}`);
      return;
    }
    if (renamed !== name) {
      const message = `테이블 이름을 바꿔 넣습니다: ${name} → ${renamed}`;
      this.report(line, message, false);
    }
    this.names.add(renamed);
    const byKey = this.columnsOf(columns);
    const table = { name: renamed, comment, columns: [...byKey.values()] };
    this.placed.set(key, { table, byKey });
  }

  private columnsOf(columns: readonly DraftColumn[]) {
    const byKey = new Map<string, ErdImportColumn>();
    const names = new Set<string>();
    for (const { key, line, name, ...rest } of columns) {
      const cells = CellsOfColumn.safeParse({
        name: toColumnName(name),
        ...rest,
      });
      if (!cells.success) {
        this.report(
          line,
          `컬럼으로 쓸 수 없는 이름이거나 값이 깁니다: ${name}`,
        );
      } else if (names.has(cells.data.name)) {
        this.report(line, `같은 이름의 컬럼이 또 있습니다: ${name}`);
      } else {
        this.noteRename(line, name, cells.data.name);
        names.add(cells.data.name);
        byKey.set(key, cells.data);
      }
    }
    return byKey;
  }

  private noteRename(line: number, before: string, after: string): void {
    if (before !== after) {
      this.report(
        line,
        `컬럼 이름을 바꿔 넣습니다: ${before} → ${after}`,
        false,
      );
    }
  }

  private relations(): ErdImportRelation[] {
    const pairs = new Set<string>();
    return this.draft.relations.flatMap(({ line, ...relation }) => {
      const from = this.endOf(relation.from);
      const to = this.endOf(relation.to);
      const pair = [from?.path, to?.path].sort().join();
      if (!from || !to || from.path === to.path) {
        this.report(line, RELATION_ENDS_MISSING);
        return [];
      }
      if (pairs.has(pair)) {
        return [];
      }
      pairs.add(pair);
      const { cardinality, onDelete } = relation;
      // 1:1은 파일에 방향이 없다. PK 쪽을 참조되는 쪽으로 본다
      const flip =
        cardinality === ErdCardinality.enum.one_to_one && to.pk && !from.pk;
      const [one, many] = flip ? [to, from] : [from, to];
      return [{ from: one.end, to: many.end, cardinality, onDelete }];
    });
  }

  private endOf({ table, column }: ErdImportRelation['from']) {
    const placed = this.placed.get(table);
    const found = placed?.byKey.get(column);
    return placed && found
      ? {
          end: { table: placed.table.name, column: found.name },
          path: `${placed.table.name}.${found.name}`,
          pk: found.pk,
        }
      : null;
  }
}

/** 이름을 ERD 규칙에 맞추고, 겹치거나 규칙에 어긋나는 것을 줄 번호와 함께 알린다 */
export const finishDraft = (draft: ImportDraft): ErdImportFile =>
  new DraftReader(draft).read();
