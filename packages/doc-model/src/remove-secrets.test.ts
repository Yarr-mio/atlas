import { SECRET_REMOVED_MARK as MARK } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  addArchitectureArrow,
  addArchitectureNode,
  updateArchitectureNode,
} from './architecture-commands.ts';
import {
  addEnvironment,
  addEnvVar,
  updateEnvironment,
  updateEnvVar,
} from './environment-commands.ts';
import { CPU_LIMIT_MS, cpuMs, WAIT_MS } from './cpu-time-test-fixture.ts';
import { deleteFixedItem } from './fixed-doc-commands.ts';
import { idOf, merge, newDoc, peerOf } from './fixed-doc-test-fixture.ts';
import { checkDocument } from './json.ts';
import { markdownTextOf, selectMarkdown } from './markdown.ts';
import { removeSecrets } from './remove-secrets.ts';
import { itemsOf } from './structure.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const FAKE_UPPER_KEY = ['AKIA', 'J7Q2M4N6P8R0T1V3'].join('');
const FAKE_PASSWORD = 'hunter42';
const FAKE_URL = `https://atlas:${FAKE_PASSWORD}@atlas.app`;
const AT = { x: 0, y: 0 };

const refused = (field: string) => ({
  ok: false,
  reason: 'invalid',
  fields: [field],
});
const stateOf = (doc: Y.Doc) =>
  Buffer.from(Y.encodeStateAsUpdate(doc)).toString('latin1');

describe('비밀이 든 글은 그 칸만 거부한다(AC-CM-07)', () => {
  it('환경 · 환경 변수 칸', () => {
    const doc = newDoc();
    const prod = idOf(addEnvironment(doc, { name: 'prod' }));
    const port = idOf(addEnvVar(doc, { name: 'PORT' }));
    const before = stateOf(doc);
    expect(updateEnvironment(doc, prod, { deployMethod: FAKE_KEY })).toEqual(
      refused('deployMethod'),
    );
    expect(updateEnvironment(doc, prod, { url: FAKE_URL })).toEqual(
      refused('url'),
    );
    expect(updateEnvVar(doc, port, { description: FAKE_KEY })).toEqual(
      refused('description'),
    );
    expect(addEnvironment(doc, { name: FAKE_KEY })).toEqual(refused('name'));
    const split = `${FAKE_KEY.slice(0, 1)}\0${FAKE_KEY.slice(1)}`;
    expect(updateEnvironment(doc, prod, { deployMethod: split })).toEqual(
      refused('deployMethod'),
    );
    expect(stateOf(doc)).toBe(before);
  });

  it('이름과 콜론을 적은 평범한 설명은 거부하지 않는다', () => {
    const doc = newDoc();
    const token = idOf(addEnvVar(doc, { name: 'API_TOKEN' }));
    const api = idOf(addArchitectureNode(doc, { name: 'api' }, AT));
    for (const description of [
      'TOKEN: 관리자에게 받는다',
      'API_KEY: 콘솔 > 설정에서 복사, 90일마다 바꾼다',
      'key: 배포 커밋 9f86d081884c7d659a2feaa0c55ad0159f86d081',
      'API_KEY: ${API_KEY}',
      'secret: https://docs.example.com/secrets',
    ]) {
      expect(updateEnvVar(doc, token, { description }).ok).toBe(true);
      expect(updateArchitectureNode(doc, api, { description }).ok).toBe(true);
    }
    const random = ['wJalrXUtnFEMI', '7K7MDENGbPxRfi'].join('');
    expect(
      updateEnvVar(doc, token, { description: `API_KEY: ${random}` }),
    ).toEqual(refused('description'));
  });

  it('구성도 노드 · 화살표 칸', () => {
    const doc = newDoc();
    const api = idOf(addArchitectureNode(doc, { name: 'api' }, AT));
    const web = idOf(addArchitectureNode(doc, { name: 'web' }, AT));
    expect(updateArchitectureNode(doc, api, { description: FAKE_KEY })).toEqual(
      refused('description'),
    );
    expect(
      addArchitectureArrow(doc, { from: web, to: api, label: FAKE_KEY }),
    ).toEqual(refused('label'));
  });
});

describe('removeSecrets', () => {
  it('명령을 거치지 않고 들어온 칸은 비밀만 바꾸고 저장 검증을 통과한다', () => {
    const doc = newDoc();
    const prod = idOf(addEnvironment(doc, { name: 'prod' }));
    const named = idOf(addEnvironment(doc, { name: 'old' }));
    const port = idOf(addEnvVar(doc, { name: 'PORT' }));
    const upper = idOf(addEnvVar(doc, { name: 'OLD' }));
    const items = itemsOf(doc);
    items.get(prod)!.set('deployMethod', `배포 ${FAKE_KEY} 뒤`);
    items.get(prod)!.set('url', FAKE_URL);
    items.get(named)!.set('name', FAKE_KEY);
    items.get(port)!.set('example', FAKE_KEY);
    items.get(port)!.set('description', FAKE_KEY);
    items.get(upper)!.set('name', FAKE_UPPER_KEY);

    removeSecrets(doc);
    expect(items.get(prod)!.toJSON()).toMatchObject({
      deployMethod: `배포 ${MARK} 뒤`,
      url: 'https://atlas:***@atlas.app',
    });
    expect(items.get(port)!.toJSON()).toMatchObject({
      description: MARK,
      example: '',
    });
    expect(checkDocument(doc, 'environment').ok).toBe(true);
    for (const secret of [FAKE_KEY, FAKE_UPPER_KEY, FAKE_PASSWORD]) {
      expect(stateOf(doc)).not.toContain(secret);
    }
  });

  it('구성도의 노드 · 화살표와 지운 항목에서도 지운다', () => {
    const doc = newDoc();
    const api = idOf(addArchitectureNode(doc, { name: 'api' }, AT));
    const web = idOf(addArchitectureNode(doc, { name: 'web' }, AT));
    const arrow = idOf(addArchitectureArrow(doc, { from: web, to: api }));
    const items = itemsOf(doc);
    items.get(arrow)!.set('label', FAKE_KEY);
    items.get(web)!.set('name', FAKE_KEY);
    items.get(api)!.set('description', FAKE_KEY);
    deleteFixedItem(doc, api);
    removeSecrets(doc);
    expect(stateOf(doc)).not.toContain(FAKE_KEY);
    expect(checkDocument(doc, 'architecture').ok).toBe(true);
  });

  it('바꾼 말이 더 길어도 칸 길이를 넘지 않는다', () => {
    const doc = newDoc();
    const api = idOf(addArchitectureNode(doc, { name: 'api' }, AT));
    const arrow = idOf(addArchitectureArrow(doc, { from: api, to: api }));
    const label = `${'가'.repeat(108)}://u:ab@h.io`;
    itemsOf(doc).get(arrow)!.set('label', label);
    removeSecrets(doc);
    expect(checkDocument(doc, 'architecture').ok).toBe(true);
  });

  it('긴 글은 비밀 부분만 바꾸고, 그동안 팀원이 쓴 글은 남는다', () => {
    const doc = newDoc();
    const text = markdownTextOf(doc);
    text.insert(0, `앞 ${FAKE_KEY} 가운데 ${FAKE_KEY} 뒤`);
    const peer = peerOf(doc);
    markdownTextOf(peer).insert(0, '팀원. ');
    removeSecrets(doc);
    merge(doc, peer);
    expect(selectMarkdown(doc)).toBe(`팀원. 앞 ${MARK} 가운데 ${MARK} 뒤`);
    expect(stateOf(doc)).not.toContain(FAKE_KEY);
    expect(stateOf(peer)).not.toContain(FAKE_KEY);
  });

  it('비밀이 없으면 문서를 바꾸지 않는다', () => {
    const doc = newDoc();
    addEnvVar(doc, { name: 'PORT', example: '3000' });
    markdownTextOf(doc).insert(0, 'pnpm dev');
    const before = stateOf(doc);
    removeSecrets(doc);
    expect(stateOf(doc)).toBe(before);
  });

  it('사이에 NUL을 끼워도 찾는다. 저장할 때 NUL이 빠져 온전한 키가 되기 때문이다', () => {
    const doc = newDoc();
    const split = (text: string) => [...text].join('\0');
    const prod = idOf(addEnvironment(doc, { name: 'prod' }));
    const port = idOf(addEnvVar(doc, { name: 'PORT' }));
    const hidden = idOf(addEnvVar(doc, { name: 'HIDDEN' }));
    const cells = (id: string) => itemsOf(doc).get(id)!;
    cells(prod).set('deployMethod', `배포 ${split(FAKE_KEY)}`);
    cells(prod).set('url', split(FAKE_URL));
    cells(port).set('example', split(FAKE_UPPER_KEY));
    cells(hidden).set('type', 'env\0_var');
    cells(hidden).delete('description');
    cells(hidden).set('descrip\0tion', FAKE_KEY);
    markdownTextOf(doc).insert(0, `앞 ${split(FAKE_KEY)} 뒤`);
    removeSecrets(doc);
    const check = checkDocument(doc, 'environment');
    expect(check.ok).toBe(true);
    for (const secret of [FAKE_KEY, FAKE_UPPER_KEY, FAKE_PASSWORD]) {
      expect(JSON.stringify(check)).not.toContain(secret);
      expect(stateOf(doc).replaceAll('\0', '')).not.toContain(secret);
    }
    expect(selectMarkdown(doc)).toBe(`앞 ${MARK} 뒤`);
    expect(cells(prod).get('deployMethod')).toBe(`배포 ${MARK}`);
    const saved = check.ok ? check.content.items : {};
    expect(saved[hidden]).toMatchObject({ type: 'env_var', description: MARK });
  });

  it(
    '비밀이 아주 많은 긴 글도 바로 끝나고, 사이의 글은 그대로 남는다',
    () => {
      const doc = newDoc();
      const count = 40_000;
      const text = (secret: string) =>
        Array.from({ length: count }, (_, n) => `${n}://a:${secret}@b `).join(
          '',
        );
      markdownTextOf(doc).insert(0, text([...FAKE_PASSWORD].join('\0')));
      const spent = cpuMs(() => removeSecrets(doc));
      expect(spent).toBeLessThan(CPU_LIMIT_MS);
      expect(selectMarkdown(doc) === text(MARK)).toBe(true);
    },
    WAIT_MS,
  );
});
