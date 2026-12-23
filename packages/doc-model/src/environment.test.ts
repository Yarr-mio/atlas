import { describe, expect, it } from 'vitest';
import {
  addEnvironment,
  addEnvVar,
  setEnvironmentOwner,
  updateEnvironment,
  updateEnvVar,
} from './environment-commands.ts';
import { selectEnvironment } from './environment-view.ts';
import { deleteFixedItem, moveFixedItem } from './fixed-doc-commands.ts';
import {
  diffFixedDoc,
  fixedDocDuplicates,
  projectFixedDoc,
} from './fixed-doc-projection.ts';
import {
  contentOf,
  idOf,
  merge,
  newDoc,
  ORIGIN,
  peerOf,
  undoOf,
} from './fixed-doc-test-fixture.ts';
import { checkDocument } from './json.ts';
import { removeSecrets } from './remove-secrets.ts';
import { itemsOf } from './structure.ts';

const content = (doc: ReturnType<typeof newDoc>) =>
  contentOf(doc, 'environment');
const REFUSED = { ok: false, reason: 'invalid', fields: ['example'] };
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4'].join('_');

function setup() {
  const doc = newDoc();
  const staging = idOf(addEnvironment(doc, { name: 'staging' }));
  const port = idOf(addEnvVar(doc, { name: 'PORT', example: '3000' }));
  return { doc, staging, port };
}

describe('환경 · 배포 명령', () => {
  it('비밀처럼 보이는 예시와 비밀 변수의 예시를 거부한다(AC-CM-07)', () => {
    const { doc, port } = setup();
    expect(addEnvVar(doc, { name: 'API_KEY', example: FAKE_KEY })).toEqual(
      REFUSED,
    );
    expect(
      addEnvVar(doc, { name: 'API_KEY', secret: true, example: 'local' }),
    ).toEqual(REFUSED);
    expect(updateEnvVar(doc, port, { example: FAKE_KEY })).toEqual(REFUSED);
    const key = idOf(addEnvVar(doc, { name: 'API_KEY', secret: true }));
    expect(updateEnvVar(doc, key, { example: 'local' })).toEqual(REFUSED);
    expect(updateEnvVar(doc, key, { description: '결제' }).ok).toBe(true);
    expect(JSON.stringify(content(doc))).not.toContain(FAKE_KEY);
  });

  it('비밀로 바꾸면 예시가 함께 지워지고, ⌘Z 한 번에 둘 다 돌아온다', () => {
    const { doc, port } = setup();
    const undo = undoOf(doc);
    updateEnvVar(doc, port, { secret: true }, ORIGIN);
    expect(selectEnvironment(doc).envVars[0]).toMatchObject({
      secret: true,
      example: '',
    });
    undo.undo();
    expect(selectEnvironment(doc).envVars[0]).toMatchObject({
      secret: false,
      example: '3000',
    });
  });

  it('비밀로 바꾸는 동안 다른 사람이 예시를 넣었으면 합친 뒤 예시만 비운다', () => {
    const { doc, port } = setup();
    const peer = peerOf(doc);
    expect(updateEnvVar(doc, port, { secret: true }).ok).toBe(true);
    expect(updateEnvVar(peer, port, { example: 'local' }).ok).toBe(true);
    const plain = idOf(addEnvVar(peer, { name: 'HOST', example: 'local' }));
    merge(doc, peer);
    // 어느 쪽 예시가 남는지는 Yjs가 정한다. 어긋난 경우를 확실히 만든다
    itemsOf(doc).get(port)!.set('example', 'local');
    expect(checkDocument(doc, 'environment').ok).toBe(false);

    removeSecrets(doc);
    const examples = Object.fromEntries(
      selectEnvironment(doc).envVars.map(({ id, example }) => [id, example]),
    );
    expect(examples).toEqual({ [port]: '', [plain]: 'local' });
    expect(checkDocument(doc, 'environment').ok).toBe(true);
  });

  it('같은 환경 이름, 같은 레포의 같은 변수 이름은 거부한다. 레포가 다르면 된다', () => {
    const { doc, staging, port } = setup();
    expect(addEnvironment(doc, { name: 'staging' })).toMatchObject({
      existing: staging,
    });
    expect(addEnvVar(doc, { name: 'PORT' })).toMatchObject({ existing: port });
    expect(addEnvVar(doc, { name: 'PORT', repoAlias: 'BE' }).ok).toBe(true);
    expect(fixedDocDuplicates(doc, 'environment').size).toBe(0);
  });

  it('환경 순서를 바꾸고 지운다', () => {
    const { doc, staging } = setup();
    const local = idOf(addEnvironment(doc, { name: 'local' }));
    moveFixedItem(doc, local, { after: null });
    deleteFixedItem(doc, staging);
    expect(selectEnvironment(doc).environments.map((e) => e.name)).toEqual([
      'local',
    ]);
  });

  it('두 사람이 동시에 더한 담당은 둘 다 남는다', () => {
    const { doc, staging } = setup();
    const peer = peerOf(doc);
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()].sort();
    setEnvironmentOwner(doc, staging, { userId: a!, on: true });
    setEnvironmentOwner(peer, staging, { userId: b!, on: true });
    merge(doc, peer);
    expect(selectEnvironment(peer).environments[0]?.owners).toEqual([a, b]);
    setEnvironmentOwner(doc, staging, { userId: a!, on: false });
    expect(selectEnvironment(doc).environments[0]?.owners).toEqual([b]);
  });
});

describe('환경 · 배포 투영 · 이력', () => {
  it('담당 · 예시는 content_hash 입력이 아니고 이력에는 남는다', () => {
    const { doc, staging, port } = setup();
    const before = content(doc);
    const hashes = () =>
      projectFixedDoc(content(doc), 'environment').map((a) => a.content);
    const start = hashes();
    setEnvironmentOwner(doc, staging, {
      userId: crypto.randomUUID(),
      on: true,
    });
    updateEnvVar(doc, port, { example: '4000' });
    expect(hashes()).toEqual(start);
    expect(
      diffFixedDoc(before, content(doc), 'environment').map((c) => [
        c.label,
        c.fields,
      ]),
    ).toEqual([
      ['staging', ['owners']],
      ['PORT', ['example']],
    ]);

    updateEnvironment(doc, staging, { url: 'https://staging.example.com' });
    expect(hashes()).not.toEqual(start);
  });

  it('기본값 그대로인 칸은 content_hash 입력에 없다(나중에 칸을 더해도 해시가 그대로)', () => {
    const doc = newDoc();
    const port = idOf(addEnvVar(doc, { name: 'PORT' }));
    const input = () =>
      projectFixedDoc(content(doc), 'environment')[0]?.content;
    expect(input()).toBe('{"name":"PORT"}');
    updateEnvVar(doc, port, { required: false });
    expect(input()).toBe('{"name":"PORT","required":false}');
    updateEnvVar(doc, port, { required: true });
    expect(input()).toBe('{"name":"PORT"}');
  });
});
