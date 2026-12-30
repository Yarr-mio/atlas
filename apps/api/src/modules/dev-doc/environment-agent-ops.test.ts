import {
  canonicalJson,
  ensureSchemaVersion,
  selectEnvironment,
  selectMarkdown,
} from '@polaris/doc-model';
import { EnvironmentEditOp } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { applyEnvironmentOps } from '@/modules/dev-doc/environment-agent-ops.ts';
import { applyInverseOps } from '@/modules/document/document-inverse-ops.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const TOKEN = ['ghp', '16C7e42F292c6912E7710c838347Ae178B4a'].join('_');
const ACCESS_KEY = ['AKIA', 'Z7QK2M5XW3RTB6NP'].join('');
const RANDOM = ['wJalrXUtnFEMI', '7K7MDENGbPxRfi'].join('');
const OTHER_RANDOM = ['q9ZtLx2VbN8s', 'Kd4RwYp7Hc3Jm'].join('');
const PRIVATE_KEY = [
  ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
  `${RANDOM}${OTHER_RANDOM}`,
  `${OTHER_RANDOM}${RANDOM}`,
  ['-----END', 'PRIVATE KEY-----'].join(' '),
].join('\n');
const BASE: EnvironmentEditOp[] = [
  { op: 'add_environment', name: 'prod', url: 'https://atlas.example.com' },
  { op: 'add_env_var', name: 'PORT', example: '3000', description: '포트' },
  { op: 'add_env_var', name: 'DB_PASSWORD', secret: true },
  { op: 'append_section', sectionTitle: '배포', content: '1. 빌드' },
];

function newDoc(ops: readonly EnvironmentEditOp[] = BASE): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  applyEnvironmentOps(doc, ops);
  return doc;
}

const stateOf = (doc: Y.Doc) =>
  canonicalJson({ ...selectEnvironment(doc), text: selectMarkdown(doc) });

describe('applyEnvironmentOps', () => {
  it('환경 · 환경 변수 · 절차 글을 한 번에 만든다', () => {
    const doc = newDoc();
    const { environments, envVars } = selectEnvironment(doc);

    expect(environments).toMatchObject([
      { name: 'prod', url: 'https://atlas.example.com', owners: [] },
    ]);
    expect(envVars).toMatchObject([
      { name: 'PORT', required: true, secret: false, example: '3000' },
      { name: 'DB_PASSWORD', secret: true, example: '' },
    ]);
    expect(selectMarkdown(doc)).toBe('## 배포\n1. 빌드\n');
  });

  it('비밀 변수로 바꾸면 있던 예시를 지우고 나머지 칸은 그대로 둔다', () => {
    const doc = newDoc();
    applyEnvironmentOps(doc, [
      { op: 'update_env_var', envVar: 'PORT', secret: true },
      { op: 'update_environment', environment: 'prod', deployMethod: 'CI' },
    ]);
    const { environments, envVars } = selectEnvironment(doc);

    expect(envVars[0]).toMatchObject({
      secret: true,
      example: '',
      description: '포트',
    });
    expect(environments[0]?.url).toBe('https://atlas.example.com');
  });

  it('레포가 다른 같은 이름의 변수는 id로 고르게 한다', () => {
    const doc = newDoc([
      ...BASE,
      { op: 'add_env_var', name: 'PORT', repoAlias: 'web' },
    ]);
    expect(() =>
      applyEnvironmentOps(doc, [{ op: 'delete_env_var', envVar: 'PORT' }]),
    ).toThrow('id로');
  });

  it.each<EnvironmentEditOp>([
    { op: 'add_env_var', name: 'KEY', secret: true, example: 'x' },
    { op: 'update_env_var', envVar: 'DB_PASSWORD', example: 'x' },
  ])('비밀 변수의 예시는 거절한다: $op', (op) => {
    expect(() => applyEnvironmentOps(newDoc(), [op])).toThrow(
      '비밀 변수에는 예시를 적을 수 없습니다',
    );
  });

  it.each<[string, EnvironmentEditOp]>([
    ['예시', { op: 'add_env_var', name: 'GITHUB_TOKEN', example: TOKEN }],
    [
      '이름이 비밀인 변수의 예시',
      { op: 'add_env_var', name: 'API_SECRET', example: RANDOM },
    ],
    ['변수 이름', { op: 'add_env_var', name: ACCESS_KEY }],
    ['환경 이름', { op: 'add_environment', name: TOKEN }],
    ['설명', { op: 'update_env_var', envVar: 'PORT', description: TOKEN }],
    [
      '배포 방법',
      { op: 'update_environment', environment: 'prod', deployMethod: TOKEN },
    ],
    ['절차 글', { op: 'str_replace', oldStr: '빌드', newStr: TOKEN }],
  ])('%s에 든 비밀 값은 거절하고 값을 메시지에 담지 않는다', (_, op) => {
    const write = () => applyEnvironmentOps(newDoc(), [op]);
    expect(write).toThrow('비밀 값');
    expect(write).not.toThrow(TOKEN);
    expect(write).not.toThrow(RANDOM);
  });

  it.each<[string, EnvironmentEditOp[]]>([
    [
      '절차 글',
      [
        { op: 'append_section', sectionTitle: '임시', content: TOKEN },
        { op: 'delete_section', sectionTitle: '임시' },
      ],
    ],
    [
      '이름이 비밀인 변수의 예시',
      [
        { op: 'add_env_var', name: 'API_SECRET', example: RANDOM },
        { op: 'update_env_var', envVar: 'API_SECRET', example: '' },
      ],
    ],
  ])('같은 요청에서 적었다가 지운 비밀 값도 거절한다: %s', (_, ops) => {
    expect(() => applyEnvironmentOps(newDoc(), ops)).toThrow('비밀 값');
  });

  it('비밀 값을 적은 연산이 몇 번째인지 알려 준다', () => {
    const ops: EnvironmentEditOp[] = [
      { op: 'add_environment', name: 'dev' },
      { op: 'update_env_var', envVar: 'PORT', description: TOKEN },
    ];
    expect(() => applyEnvironmentOps(newDoc(), ops)).toThrow(
      'ops[1] update_env_var: 비밀 값',
    );
  });

  it('id로 가리킨 비밀 변수의 예시도 적었다가 지우면 거절한다', () => {
    const doc = newDoc([...BASE, { op: 'add_env_var', name: 'API_SECRET' }]);
    const { id } = selectEnvironment(doc).envVars.at(-1)!;
    expect(() =>
      applyEnvironmentOps(doc, [
        { op: 'update_env_var', envVar: id, example: RANDOM },
        { op: 'update_env_var', envVar: id, example: '' },
      ]),
    ).toThrow('비밀 값');
  });

  it('같은 요청에서 이름을 바꾼 변수를 id로 가리켜도 새 이름으로 판단한다', () => {
    const renameAndFill = (from: string, to: string): EnvironmentEditOp[] => {
      const { id } = selectEnvironment(doc).envVars.find(
        ({ name }) => name === from,
      )!;
      return [
        { op: 'update_env_var', envVar: id, name: to },
        { op: 'update_env_var', envVar: id, example: RANDOM },
        { op: 'update_env_var', envVar: id, example: '' },
      ];
    };
    const doc = newDoc([...BASE, { op: 'add_env_var', name: 'API_SECRET' }]);

    expect(() =>
      applyEnvironmentOps(doc, renameAndFill('PORT', 'NEW_SECRET')),
    ).toThrow('ops[1] update_env_var: 비밀 값');
    expect(
      applyEnvironmentOps(doc, renameAndFill('API_SECRET', 'BUILD_ID')).items,
    ).toHaveLength(3);
  });

  it.each<[string, string, EnvironmentEditOp]>([
    [
      '여러 값 가운데 하나만 지우기',
      `API_TOKEN=${RANDOM},${OTHER_RANDOM}`,
      { op: 'str_replace', oldStr: `,${OTHER_RANDOM}`, newStr: '' },
    ],
    [
      '이름 일부만 적어 고치기',
      `PUBLIC_KEY=${RANDOM} 옛 설명`,
      {
        op: 'str_replace',
        oldStr: `KEY=${RANDOM} 옛 설명`,
        newStr: `KEY=${RANDOM} 새 설명`,
      },
    ],
    [
      '줄바꿈만 다른 개인 키를 그대로 두기',
      `## 키\r\n${PRIVATE_KEY.replaceAll('\n', '\r\n')}\r\n`,
      { op: 'replace_section', sectionTitle: '키', content: PRIVATE_KEY },
    ],
  ])('사람이 적어 둔 비밀 값을 둔 채 고칠 수 있다: %s', (_, text, op) => {
    const doc = newDoc([]);
    doc.getText('markdown').insert(0, text);
    expect(applyEnvironmentOps(doc, [op]).items).toHaveLength(1);
  });

  it('사람이 이미 적어 둔 비밀 값 때문에 다른 수정을 막지 않는다', () => {
    const doc = newDoc();
    doc.getText('markdown').insert(0, `${TOKEN}\n`);

    applyEnvironmentOps(doc, [
      { op: 'update_env_var', envVar: 'PORT', example: '4000' },
    ]);
    expect(selectEnvironment(doc).envVars[0]?.example).toBe('4000');
  });

  it('환경 변수의 값 칸은 스키마에서 거절한다', () => {
    const parsed = EnvironmentEditOp.safeParse({
      op: 'add_env_var',
      name: 'PORT',
      value: '3000',
    });
    expect(parsed.success).toBe(false);
  });

  it('섞인 변경을 처음과 같게 되돌린다', () => {
    const doc = newDoc();
    const before = stateOf(doc);
    const { inverseOps } = applyEnvironmentOps(doc, [
      { op: 'update_env_var', envVar: 'PORT', secret: true },
      { op: 'delete_env_var', envVar: 'DB_PASSWORD' },
      { op: 'add_environment', name: 'dev' },
      { op: 'delete_environment', environment: 'prod' },
      { op: 'delete_section', sectionTitle: '배포' },
    ]);
    expect(stateOf(doc)).not.toBe(before);

    applyInverseOps(doc, inverseOps);
    expect(stateOf(doc)).toBe(before);
  });
});
