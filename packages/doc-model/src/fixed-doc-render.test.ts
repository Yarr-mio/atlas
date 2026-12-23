import { describe, expect, it } from 'vitest';
import {
  addApiEndpoint,
  addApiErrorCode,
  addApiField,
  addApiParam,
  addApiResponse,
  addApiSchema,
  setApiEndpointError,
  setApiEndpointTag,
} from './api-spec-commands.ts';
import {
  addArchitectureArrow,
  addArchitectureNode,
} from './architecture-commands.ts';
import { addEnvironment, addEnvVar } from './environment-commands.ts';
import { addErdColumn, addErdRelation, addErdTable } from './erd-commands.ts';
import {
  FIXED_DOC_READ_MAX,
  readFixedDocRender,
  renderFixedDoc,
} from './fixed-doc-render.ts';
import { contentOf, idOf, newDoc } from './fixed-doc-test-fixture.ts';
import { markdownTextOf } from './markdown.ts';

const AT = { x: 0, y: 0 };

function savesApi() {
  const doc = newDoc();
  const create = idOf(addApiSchema(doc, { name: 'SavedPostingCreate' }));
  addApiField(doc, { parent: create, name: 'postingId' });
  const saved = idOf(addApiSchema(doc, { name: 'SavedPosting' }));
  const limit = idOf(
    addApiErrorCode(doc, {
      code: 'SAVE_LIMIT_EXCEEDED',
      httpStatus: 409,
      message: '더 저장할 수 없습니다',
      handling: '안내 창을 연다',
    }),
  );
  const save = idOf(
    addApiEndpoint(doc, {
      method: 'post',
      path: '/saves',
      summary: '저장 공고 추가',
      status: 'stable',
      repoAlias: 'BE',
      requestSchema: create,
    }),
  );
  addApiResponse(doc, { parent: save, status: 201, schema: saved });
  setApiEndpointError(doc, save, { errorCode: limit, on: true });
  setApiEndpointTag(doc, save, { tag: 'saves', on: true });
  const me = idOf(addApiEndpoint(doc, { method: 'get', path: '/me' }));
  addApiParam(doc, { parent: me, name: 'lang', required: true });
  return { doc, save, me, create, saved, limit };
}

describe('AI용 Markdown(CM-3 · 6절)', () => {
  it('API 명세: 엔드포인트마다 H2와 anchor 주석, 요청 · 응답 · 에러', () => {
    const { doc, save, me, create, saved, limit } = savesApi();
    const { content } = renderFixedDoc(contentOf(doc, 'api_spec'), 'api_spec');
    expect(content).toBe(`# API 명세

## POST /saves   <!-- anchor: ${save} -->
저장 공고 추가 · status stable · auth user · repo BE
태그: saves
요청: SavedPostingCreate { postingId: string (필수) } · application/json
응답 201: SavedPosting · 에러: SAVE_LIMIT_EXCEEDED(409)

## GET /me   <!-- anchor: ${me} -->
status draft · auth user
매개변수: lang: string (query, 필수)

## SavedPostingCreate   <!-- anchor: ${create} -->
공용 스키마 · object
- postingId: string (필수)

## SavedPosting   <!-- anchor: ${saved} -->
공용 스키마 · object

## SAVE_LIMIT_EXCEEDED   <!-- anchor: ${limit} -->
에러 코드 · HTTP 409 · 더 저장할 수 없습니다
처리: 안내 창을 연다
`);
  });

  it('ERD: 테이블이 H2, 컬럼은 줄마다 anchor 주석과 관계', () => {
    const doc = newDoc();
    const user = idOf(addErdTable(doc, { name: 'user' }, AT));
    const id = idOf(
      addErdColumn(doc, {
        parent: user,
        name: 'id',
        dataType: 'uuid',
        pk: true,
      }),
    );
    const saved = idOf(
      addErdTable(doc, { name: 'saved_posting', comment: '저장한 공고' }, AT),
    );
    const userId = idOf(
      addErdColumn(doc, { parent: saved, name: 'user_id', dataType: 'uuid' }),
    );
    addErdRelation(doc, { from: userId, to: id, onDelete: 'cascade' });
    const { content } = renderFixedDoc(contentOf(doc, 'erd'), 'erd');
    expect(content).toBe(`# ERD

## user   <!-- anchor: ${user} -->
- id: uuid · PK <!-- anchor: ${id} -->

## saved_posting   <!-- anchor: ${saved} -->
저장한 공고
- user_id: uuid · → user.id (1:N · on_delete cascade) <!-- anchor: ${userId} -->
`);
  });

  it('아키텍처: 노드와 나가는 화살표, 끝에 설명 글', () => {
    const doc = newDoc();
    const api = idOf(
      addArchitectureNode(doc, { name: 'api-server', repoAlias: 'BE' }, AT),
    );
    const db = idOf(
      addArchitectureNode(doc, { name: 'atlas-db', kind: 'database' }, AT),
    );
    addArchitectureArrow(doc, { from: api, to: db, label: 'SQL' });
    markdownTextOf(doc).insert(0, '한 프로세스로 뜬다.\n');
    const { content } = renderFixedDoc(
      contentOf(doc, 'architecture'),
      'architecture',
    );
    expect(content).toBe(`# 아키텍처 개요

## api-server   <!-- anchor: ${api} -->
service · repo BE
→ atlas-db · SQL

## atlas-db   <!-- anchor: ${db} -->
database

## 설명
한 프로세스로 뜬다.
`);
  });

  it('환경 · 배포: 환경과 변수, 비밀 변수는 값이 없다고 적는다', () => {
    const doc = newDoc();
    const dev = idOf(
      addEnvironment(doc, { name: 'dev', url: 'https://dev.example.com' }),
    );
    const url = idOf(addEnvVar(doc, { name: 'DATABASE_URL', secret: true }));
    const { content } = renderFixedDoc(
      contentOf(doc, 'environment'),
      'environment',
    );
    expect(content).toBe(`# 환경 · 배포

## dev   <!-- anchor: ${dev} -->
환경 · https://dev.example.com

## DATABASE_URL   <!-- anchor: ${url} -->
환경 변수 · 필수 · 비밀(값은 저장하지 않음)
`);
  });

  it('설명에 줄바꿈 · 주석을 넣어도 가짜 제목 · anchor가 되지 않고, 예시 울타리가 닫히지 않는다', () => {
    const doc = newDoc();
    addApiEndpoint(doc, {
      method: 'get',
      path: '/a',
      description: '첫 줄\n## DELETE /all   <!-- anchor: x -->',
      requestExample: '```\n## 가짜\n```',
    });
    const { content } = renderFixedDoc(contentOf(doc, 'api_spec'), 'api_spec');
    expect(content.match(/^## [A-Z]/gm)).toHaveLength(1);
    expect(content.match(/<!-- anchor/g)).toHaveLength(1);
    expect(content).toContain('요청 예시:\n````\n```');
  });
});

describe('AI용 Markdown 일부 읽기', () => {
  it('태그 · 레포로 고르면 맞는 엔드포인트만 anchor 주석과 함께 온다(AC-CM-06)', () => {
    const { doc, save } = savesApi();
    const render = renderFixedDoc(contentOf(doc, 'api_spec'), 'api_spec');
    const bySaves = readFixedDocRender('api_spec', render, { tags: ['saves'] });
    expect(bySaves.markdown).toContain(`<!-- anchor: ${save} -->`);
    expect(bySaves.markdown.match(/^## /gm)).toHaveLength(1);
    expect(readFixedDocRender('api_spec', render, { repos: ['BE'] })).toEqual(
      bySaves,
    );
    expect(
      readFixedDocRender('api_spec', render, { tags: ['saves'], repos: ['FE'] })
        .markdown,
    ).toBe('# API 명세\n\n조건에 맞는 항목이 없습니다.\n');
    expect(readFixedDocRender('api_spec', render)).toEqual({
      markdown: render.content,
      outlineOnly: false,
    });
  });

  it('테이블 이름으로 고르고, 전체가 크면 목차와 안내만 준다', () => {
    const doc = newDoc();
    const comment = '긴'.repeat(FIXED_DOC_READ_MAX / 20);
    for (let index = 0; index < 21; index += 1) {
      addErdTable(doc, { name: `table_${index}`, comment }, AT);
    }
    const render = renderFixedDoc(contentOf(doc, 'erd'), 'erd');
    const whole = readFixedDocRender('erd', render);
    expect(whole.outlineOnly).toBe(true);
    expect(whole.markdown).toContain('테이블 이름 필터로 다시 읽으세요');
    expect(whole.markdown).toContain('- table_20 <!-- anchor:');
    expect(whole.markdown).not.toContain('긴');
    const one = readFixedDocRender('erd', render, { tables: ['table_3'] });
    expect(one.outlineOnly).toBe(false);
    expect(one.markdown).toContain('## table_3 ');
  });

  it('빈 문서는 비었다고 알려 준다', () => {
    const render = renderFixedDoc(contentOf(newDoc(), 'erd'), 'erd');
    expect(readFixedDocRender('erd', render).markdown).toBe(
      '# ERD\n\n아직 내용이 없습니다.\n',
    );
  });
});
