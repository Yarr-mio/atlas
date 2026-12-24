import { DbmlTableReader } from '@/editors/erd/exchange/lib/dbml-table';
import {
  DELETE,
  inlineRef,
  onDeleteOf,
  refRelations,
  type RefSide,
  refSide,
  splitRef,
  splitSettings,
} from '@/editors/erd/exchange/lib/dbml-parts';
import {
  type DraftRelation,
  type DraftTable,
  type ErdImportFile,
  finishDraft,
} from '@/editors/erd/exchange/lib/import-draft';
import { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
import {
  isMark,
  Mark,
  type Statement,
  toStatements,
} from '@/editors/erd/exchange/lib/statements';
import { type Token, tokenize } from '@/editors/erd/exchange/lib/tokens';

/** ERD에 담지 않는 블록. 테이블에는 영향이 없다 */
const SKIPPED_BLOCKS: ReadonlyMap<string, string> = new Map([
  ['project', 'Project 정보는 가져오지 않습니다'],
  ['enum', 'Enum의 값 목록은 가져오지 않습니다(컬럼 타입 이름은 남습니다)'],
  ['tablegroup', 'TableGroup은 가져오지 않습니다'],
  ['note', '메모(Note)는 가져오지 않습니다'],
  ['records', '예시 데이터(records)는 가져오지 않습니다'],
]);

/** `a.b > c.d`를 관계선으로. own이 있으면 왼쪽은 그 컬럼이다. 못 읽으면 null */
function relationsIn(tokens: readonly Token[], own: RefSide | undefined) {
  const ref = splitRef(tokens);
  if (!ref) {
    return null;
  }
  const { operator } = ref;
  const right = refSide(ref.right);
  if (own) {
    return right && refRelations(inlineRef(own, operator, right));
  }
  const left = refSide(ref.left);
  return left && right && refRelations({ left, operator, right });
}

const REF_NAME_SKIPPED = '관계 이름은 가져오지 않습니다';

type Reader = (statement: Statement) => void;

class DbmlReader {
  readonly log: IssueLog;
  readonly tables: DraftTable[] = [];
  private readonly relations: DraftRelation[] = [];
  /** `Table user as U`의 별칭 → 테이블 */
  private readonly aliases = new Map<string, string>();
  private readonly readers: ReadonlyMap<string, Reader> = new Map([
    ['table', (statement: Statement) => this.table(statement)],
    ['ref', (statement: Statement) => this.ref(statement)],
  ]);

  constructor(text: string) {
    this.log = new IssueLog(text);
  }

  read(statement: Statement): void {
    this.log.tick();
    const keyword = statement.head[0]?.value.toLowerCase() ?? '';
    const reader = this.readers.get(keyword);
    const skipped = SKIPPED_BLOCKS.get(keyword);
    if (reader) {
      reader(statement);
    } else if (skipped !== undefined) {
      this.log.skipped(statement.head, skipped);
    } else {
      this.log.unread(statement.head);
    }
  }

  /** 별칭은 파일 어디서든 쓸 수 있어 다 읽은 뒤에 푼다 */
  allRelations(): DraftRelation[] {
    const resolve = (end: DraftRelation['from']) => ({
      ...end,
      table: this.aliases.get(end.table) ?? end.table,
    });
    return this.relations.map((relation) => ({
      ...relation,
      from: resolve(relation.from),
      to: resolve(relation.to),
    }));
  }

  private table(statement: Statement): void {
    const reader = new DbmlTableReader(this.log, (line, settings, own) =>
      this.addRef(line, settings, own),
    );
    const read = reader.read(statement);
    if (read) {
      this.tables.push(read.table);
      if (read.alias !== null) {
        this.aliases.set(read.alias, read.table.key);
      }
    }
  }

  /** `Ref 이름: a.b > c.d [delete: cascade]` 또는 `Ref { … }` */
  private ref({ head, body }: Statement): void {
    const colon = head.findIndex((token) => isMark(token, Mark.Colon));
    const named = body ? head.length > 1 : colon > 1;
    if (named) {
      this.log.skipped(head, REF_NAME_SKIPPED);
    }
    if (body) {
      for (const line of body) {
        this.log.tick();
        this.addRef(line.head, line.head);
      }
      return;
    }
    this.addRef(head, colon === -1 ? [] : head.slice(colon + 1));
  }

  /** own은 컬럼 설정 `[ref: > a.b]`의 왼쪽(그 컬럼) */
  private addRef(
    line: readonly Token[],
    tokens: readonly Token[],
    own?: RefSide,
  ): void {
    const { main, settings } = splitSettings(tokens);
    const onDelete = onDeleteOf(settings);
    const found = relationsIn(main, own);
    if (!found || onDelete === undefined) {
      this.log.unread(line);
      return;
    }
    for (const { name } of settings) {
      if (name !== DELETE) {
        this.log.skipped(line, `관계 설정 ${name}은(는) 가져오지 않습니다`);
      }
    }
    const at = line[0]?.line ?? 1;
    for (const relation of found) {
      this.relations.push({ ...relation, onDelete, line: at });
    }
  }
}

/** DBML → 가져올 ERD. ERD가 담지 않는 것과 못 읽은 것은 줄 번호와 함께 알린다 */
export function parseDbml(source: string): ErdImportFile {
  const { text, tokens, issues } = tokenize(source, false);
  const tree = toStatements(tokens);
  const reader = new DbmlReader(text);
  for (const statement of tree.statements) {
    reader.read(statement);
  }
  return finishDraft({
    tables: reader.tables,
    relations: reader.allRelations(),
    issues: [...issues, ...tree.issues, ...reader.log.issues],
  });
}
