import {
  type ErdImportFile,
  finishDraft,
} from '@/editors/erd/exchange/lib/import-draft';
import { IssueLog } from '@/editors/erd/exchange/lib/issue-log';
import { docsOf, withoutDocs } from '@/editors/erd/exchange/lib/prisma-field';
import {
  type PrismaModel,
  PrismaModelReader,
  type PrismaNames,
} from '@/editors/erd/exchange/lib/prisma-model';
import { prismaRelations } from '@/editors/erd/exchange/lib/prisma-relations';
import {
  type Statement,
  toStatements,
} from '@/editors/erd/exchange/lib/statements';
import { tokenize } from '@/editors/erd/exchange/lib/tokens';

const Block = { Model: 'model', Enum: 'enum' } as const;

/** ERD에 담지 않는 블록. 테이블에는 영향이 없다 */
const SKIPPED_BLOCKS: ReadonlyMap<string, string> = new Map([
  ['datasource', 'datasource 설정은 가져오지 않습니다'],
  ['generator', 'generator 설정은 가져오지 않습니다'],
  [Block.Enum, 'enum의 값 목록은 가져오지 않습니다(컬럼 타입 이름은 남습니다)'],
  ['view', 'view는 가져오지 않습니다'],
]);

interface PrismaBlock {
  readonly keyword: string;
  readonly name: string;
  readonly statement: Statement;
  /** 바로 위의 `///` 주석 */
  readonly docs: readonly string[];
}

function blocksOf(
  statements: readonly Statement[],
  log: IssueLog,
): PrismaBlock[] {
  const blocks: PrismaBlock[] = [];
  let docs: string[] = [];
  for (const { head, body } of statements) {
    log.tick();
    const tokens = withoutDocs(head);
    for (const doc of docsOf(head)) {
      docs.push(doc);
    }
    if (tokens.length > 0) {
      const [keyword, name] = tokens.map(({ value }) => value);
      const statement = { head: tokens, body };
      blocks.push({
        keyword: keyword ?? '',
        name: name ?? '',
        statement,
        docs,
      });
      docs = [];
    }
  }
  return blocks;
}

const namesOf = (blocks: readonly PrismaBlock[], keyword: string) =>
  new Set(
    blocks.filter((block) => block.keyword === keyword).map(({ name }) => name),
  );

function modelsOf(
  blocks: readonly PrismaBlock[],
  log: IssueLog,
): PrismaModel[] {
  const names: PrismaNames = {
    models: namesOf(blocks, Block.Model),
    enums: namesOf(blocks, Block.Enum),
  };
  return blocks.flatMap(({ keyword, name, statement, docs }) => {
    if (keyword === Block.Model && name !== '' && statement.body) {
      return [new PrismaModelReader(log, names, name).read(statement, docs)];
    }
    const skipped = SKIPPED_BLOCKS.get(keyword);
    if (skipped === undefined) {
      log.unread(statement.head);
    } else {
      log.skipped(statement.head, skipped);
    }
    return [];
  });
}

/** Prisma schema → 가져올 ERD. ERD가 담지 않는 것과 못 읽은 것은 줄 번호와 함께 알린다 */
export function parsePrisma(source: string): ErdImportFile {
  const { text, tokens, issues } = tokenize(source, true);
  const tree = toStatements(tokens);
  const log = new IssueLog(text);
  const models = modelsOf(blocksOf(tree.statements, log), log);
  const relations = prismaRelations(models, log);
  return finishDraft({
    tables: models.map(({ table }) => table),
    relations,
    issues: [...issues, ...tree.issues, ...log.issues],
  });
}
