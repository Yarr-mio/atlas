import {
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

function newDoc(ops: readonly ArchitectureEditOp[] = BASE): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  applyArchitectureOps(doc, ops);
  return doc;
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
    const doc = newDoc([
      ...BASE,
      { op: 'add_arrow', from: 'api', to: 'db', label: '큐' },
    ]);
    const ends = { from: 'api', to: 'db' };

    expect(() =>
      applyArchitectureOps(doc, [{ op: 'delete_arrow', ...ends }]),
    ).toThrow('label');
    applyArchitectureOps(doc, [{ op: 'delete_arrow', ...ends, label: '큐' }]);
    expect(selectArchitecture(doc).arrows).toMatchObject([{ label: 'SQL' }]);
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
