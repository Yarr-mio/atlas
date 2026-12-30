import {
  addArchitectureArrow,
  canonicalJson,
  ensureSchemaVersion,
  markdownTextOf,
  selectArchitecture,
  selectMarkdown,
} from '@polaris/doc-model';
import type { ArchitectureEditOp } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { applyArchitectureOps } from '@/modules/dev-doc/architecture-agent-ops.ts';
import { applyInverseOps } from '@/modules/document/document-inverse-ops.ts';

const BASE: ArchitectureEditOp[] = [
  { op: 'add_node', name: 'api', repoAlias: 'atlas', description: 'NestJS' },
  { op: 'add_node', name: 'db', kind: 'database' },
  { op: 'add_arrow', from: 'api', to: 'db', label: 'SQL' },
  { op: 'append_section', sectionTitle: '구성 이유', content: '한 프로세스' },
];

type Arrow = ReturnType<typeof selectArchitecture>['arrows'][number];

function newDoc(ops: readonly ArchitectureEditOp[] = BASE): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  applyArchitectureOps(doc, ops);
  return doc;
}

function newCopy(doc: Y.Doc): Y.Doc {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
  return copy;
}

const stateOf = (doc: Y.Doc) =>
  canonicalJson({ ...selectArchitecture(doc), text: selectMarkdown(doc) });

describe('applyArchitectureOps', () => {
  it('노드 · 화살표 · 설명 글을 한 번에 만든다', () => {
    const doc = newDoc();
    const { nodes, arrows } = selectArchitecture(doc);

    expect(nodes).toMatchObject([
      { name: 'api', kind: 'service', repoAlias: 'atlas' },
      { name: 'db', kind: 'database', repoAlias: null },
    ]);
    expect(arrows).toMatchObject([
      { from: nodes[0]!.id, to: nodes[1]!.id, label: 'SQL' },
    ]);
    expect(selectMarkdown(doc)).toBe('## 구성 이유\n한 프로세스\n');
  });

  it('수정에서 보내지 않은 칸은 그대로 둔다', () => {
    const doc = newDoc();
    applyArchitectureOps(doc, [
      { op: 'update_node', node: 'api', name: 'api-server' },
      { op: 'update_arrow', from: 'api-server', to: 'db', newLabel: 'Prisma' },
      { op: 'str_replace', oldStr: '한 프로세스', newStr: '두 프로세스' },
    ]);

    expect(selectArchitecture(doc).nodes[0]).toMatchObject({
      name: 'api-server',
      repoAlias: 'atlas',
      description: 'NestJS',
    });
    expect(selectArchitecture(doc).arrows[0]?.label).toBe('Prisma');
    expect(selectMarkdown(doc)).toContain('두 프로세스');
  });

  it('저장된 글에 NUL이 있어도 읽을 때 본 글로 고치고, NUL은 남기지 않는다', () => {
    const doc = newDoc();
    markdownTextOf(doc).insert('## 구성 이유\n한'.length, '\0');
    applyArchitectureOps(doc, [
      { op: 'str_replace', oldStr: '한 프로세스', newStr: '두 프로세스' },
    ]);
    expect(selectMarkdown(doc)).toBe('## 구성 이유\n두 프로세스\n');
  });

  it('이름이 같은 노드가 여럿이면 id로 고르게 한다', () => {
    const doc = newDoc([...BASE, { op: 'add_node', name: 'db' }]);
    const remove = (node: string) =>
      applyArchitectureOps(doc, [{ op: 'delete_node', node }]);
    const { id } = selectArchitecture(doc).nodes[2]!;

    expect(() => remove('db')).toThrow(id);
    remove(id);
    expect(selectArchitecture(doc).nodes).toHaveLength(2);
  });

  it('두 노드 사이에 화살표가 여럿이면 라벨로 고른다', () => {
    const doc = newDoc();
    const [{ from, to }] = selectArchitecture(doc).arrows as [Arrow];
    addArchitectureArrow(doc, { from, to, label: '큐' });
    const ends = { from: 'api', to: 'db' };

    expect(() =>
      applyArchitectureOps(doc, [{ op: 'delete_arrow', ...ends }]),
    ).toThrow('label');
    expect(() =>
      applyArchitectureOps(doc, [
        { op: 'update_arrow', ...ends, label: '큐', newLabel: 'SQL' },
      ]),
    ).toThrow('이미');
    applyArchitectureOps(doc, [{ op: 'delete_arrow', ...ends, label: '큐' }]);
    expect(selectArchitecture(doc).arrows).toMatchObject([{ label: 'SQL' }]);
  });

  it('방향과 라벨이 모두 같은 화살표가 겹쳐 있으면 함께 고치고 지운다', () => {
    const doc = newDoc();
    const [{ from, to }] = selectArchitecture(doc).arrows as [Arrow];
    addArchitectureArrow(doc, { from, to, label: 'SQL' });
    const before = stateOf(doc);
    const ends = { from: 'api', to: 'db' };

    const { inverseOps } = applyArchitectureOps(doc, [
      { op: 'update_arrow', ...ends, newLabel: 'Prisma' },
      { op: 'delete_arrow', ...ends },
    ]);
    expect(selectArchitecture(doc).arrows).toEqual([]);
    applyInverseOps(doc, inverseOps);
    expect(stateOf(doc)).toBe(before);
  });

  it('똑같은 화살표가 너무 많이 겹쳐 있으면 웹에서 지우게 한다', () => {
    const doc = newDoc();
    const [{ from, to }] = selectArchitecture(doc).arrows as [Arrow];
    for (let count = 0; count < 10; count += 1) {
      addArchitectureArrow(doc, { from, to, label: 'SQL' });
    }
    expect(() =>
      applyArchitectureOps(doc, [
        { op: 'delete_arrow', from: 'api', to: 'db' },
      ]),
    ).toThrow('웹에서');
  });

  it.each([
    ['이미 이은 두 노드', { from: 'api', to: 'db', label: '큐' }],
    ['반대 방향', { from: 'db', to: 'api' }],
    ['자기 자신', { from: 'api', to: 'api' }],
  ])('웹에서 이을 수 없는 화살표는 거절한다: %s', (_, ends) => {
    expect(() =>
      applyArchitectureOps(newDoc(), [{ op: 'add_arrow', ...ends }]),
    ).toThrow(/이미|서로 다른/);
  });

  it.each<ArchitectureEditOp>([
    { op: 'append_section', sectionTitle: 'A', content: '가\n## B\n나' },
    { op: 'replace_section', sectionTitle: '구성 이유', content: '## B' },
  ])(
    '한 번에 되돌릴 수 없게 되는 H2 제목은 content에 받지 않는다: $op',
    (op) => {
      expect(() => applyArchitectureOps(newDoc(), [op])).toThrow('H2');
    },
  );

  it.each<ArchitectureEditOp>([
    { op: 'append_section', sectionTitle: '설치', content: '1.\r\n2.\r\n' },
    { op: 'replace_section', sectionTitle: '구성 이유', content: '1.\r\n2.' },
  ])('CRLF로 적은 글도 바로 되돌릴 수 있다: $op', (op) => {
    const doc = newDoc();
    const before = stateOf(doc);
    const { inverseOps } = applyArchitectureOps(doc, [op]);
    expect(selectMarkdown(doc)).toContain('1.\n2.');
    applyInverseOps(doc, inverseOps);
    expect(stateOf(doc)).toBe(before);
  });

  it('코드 블록 안의 ##는 제목이 아니다', () => {
    const content = '```sh\n## 주석\n```';
    const ops = [
      { op: 'append_section' as const, sectionTitle: '실행', content },
    ];
    expect(applyArchitectureOps(newDoc(), ops).items).toHaveLength(1);
  });

  it('빈 레포는 웹처럼 없음으로 저장한다', () => {
    const doc = newDoc();
    applyArchitectureOps(doc, [
      { op: 'update_node', node: 'api', repoAlias: '' },
      { op: 'add_node', name: 'web', repoAlias: ' ' },
    ]);
    expect(
      selectArchitecture(doc).nodes.map(({ repoAlias }) => repoAlias),
    ).toEqual([null, null, null]);
  });

  it('비밀 값으로 보이는 글은 거절하고, 메시지에 그 값을 담지 않는다', () => {
    const doc = newDoc();
    const password = 'hunter42';
    const url = `postgres://atlas:${password}@db.internal:5432/atlas`;
    const write = () =>
      applyArchitectureOps(doc, [
        { op: 'append_section', sectionTitle: '접속', content: url },
      ]);

    expect(write).toThrow('비밀 값');
    expect(write).not.toThrow(password);
  });

  it('긴 글을 여러 번 고쳐 역연산이 너무 커지는 요청은 거절하고, 한 번 고치는 것은 받는다', () => {
    const doc = newDoc();
    const text = markdownTextOf(doc);
    text.insert(text.length, '긴 글 '.repeat(200_000));
    const churn: ArchitectureEditOp[] = Array.from({ length: 5 }, () => [
      { op: 'append_section' as const, sectionTitle: '임시', content: 'a' },
      { op: 'delete_section' as const, sectionTitle: '임시' },
    ]).flat();

    expect(() => applyArchitectureOps(newCopy(doc), churn)).toThrow('나누어');
    expect(applyArchitectureOps(doc, churn.slice(0, 1)).items).toHaveLength(1);
  });

  it('노드 · 화살표 · 설명 글의 변경을 처음과 같게 되돌린다', () => {
    const doc = newDoc();
    const before = stateOf(doc);
    const { inverseOps } = applyArchitectureOps(doc, [
      { op: 'delete_node', node: 'db' },
      { op: 'add_node', name: 'redis' },
      { op: 'add_arrow', from: 'api', to: 'redis' },
      { op: 'update_node', node: 'api', description: '' },
      { op: 'replace_section', sectionTitle: '구성 이유', content: '바뀜' },
      { op: 'append_section', sectionTitle: '다음', content: '계획' },
    ]);
    expect(stateOf(doc)).not.toBe(before);

    applyInverseOps(doc, inverseOps);
    expect(stateOf(doc)).toBe(before);
  });
});
