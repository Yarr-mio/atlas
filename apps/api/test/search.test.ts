import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type SeededProject,
  type SeededTeam,
  SearchFixture,
} from './support/search-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let f: SearchFixture;
let team: SeededTeam;
let atlas: SeededProject;
let mio: SeededProject;

beforeAll(async () => {
  f = await SearchFixture.start();
  team = await f.team('Polaris 팀');
  atlas = await f.project(team, 'ATLAS');
  mio = await f.project(team, 'MIO');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await f.stop();
});

describe('⌘K 검색 (IA-6 · P-8)', () => {
  it('pg_trgm 확장과 anchor 이름 · 코드 인덱스가 마이그레이션으로 생긴다', async () => {
    // eslint-disable-next-line no-restricted-syntax -- 마이그레이션 적용 확인(시스템 카탈로그 조회)
    const rows = await f.testDb.prisma.$queryRaw<{ name: string }[]>`
      SELECT extname AS name FROM pg_extension WHERE extname = 'pg_trgm'
      UNION ALL
      SELECT indexname FROM pg_indexes WHERE tablename = 'anchor' AND indexdef LIKE '%gin_trgm_ops%'
      ORDER BY name`;
    expect(rows.map((row) => row.name)).toEqual([
      'anchor_code_idx',
      'anchor_label_idx',
      'pg_trgm',
    ]);
  });

  it('항목 이름 · 코드로 찾고, 지금 프로젝트 결과를 먼저 · 다른 프로젝트는 따로 묶는다', async () => {
    const [fr] = await f.anchors(team, atlas.documents.prd, [
      { kind: 'requirement', label: '채팅 재연결', code: 'FR-03' },
    ]);
    const [policy] = await f.anchors(team, atlas.documents.policy, [
      { kind: 'policy_row', label: '세션 유지', code: 'REQ-SV-011' },
    ]);
    const [other] = await f.anchors(team, mio.documents.flow, [
      { kind: 'flow_step', label: '소켓 재연결 안내' },
    ]);

    const result = await f.result(team, { q: '재연결', project: 'ATLAS' });
    expect(result.current).toEqual([
      expect.objectContaining({
        type: 'item',
        itemKey: fr,
        documentId: atlas.documents.prd,
        documentKind: 'prd',
        anchorKind: 'requirement',
        label: '채팅 재연결',
        code: 'FR-03',
        project: { key: 'ATLAS', name: 'ATLAS 프로젝트' },
      }),
    ]);
    expect(result.others).toEqual([
      expect.objectContaining({
        itemKey: other,
        project: { key: 'MIO', name: 'MIO 프로젝트' },
      }),
    ]);

    const byCode = await f.result(team, { q: 'req-sv', project: 'ATLAS' });
    expect(byCode.current).toEqual([
      expect.objectContaining({ itemKey: policy }),
    ]);

    const withoutProject = await f.result(team, { q: '재연결' });
    expect(withoutProject.current).toEqual([]);
    expect(withoutProject.others).toHaveLength(2);
  });

  it('기획 문서는 종류 이름으로 찾는다', async () => {
    const result = await f.result(team, { q: '정책', project: 'MIO' });
    expect(result.current).toContainEqual({
      type: 'document',
      documentId: mio.documents.policy,
      documentKind: 'policy',
      project: { key: 'MIO', name: 'MIO 프로젝트' },
    });
    expect(result.others).toContainEqual(
      expect.objectContaining({
        type: 'document',
        documentId: atlas.documents.policy,
      }),
    );
  });

  it('지운 항목 · 휴지통의 문서 · 지운 프로젝트는 나오지 않는다', async () => {
    const gone = await f.project(team, 'GONE');
    await f.anchors(team, atlas.documents.ia, [
      { kind: 'ia_node', label: '사라진 메뉴', deleted: true },
    ]);
    await f.anchors(team, atlas.documents.screens, [
      { kind: 'screen', label: '사라진 화면' },
    ]);
    await f.anchors(team, gone.documents.prd, [
      { kind: 'requirement', label: '사라진 요구사항' },
    ]);
    const tenant = f.testDb.db.tenant(team.id);
    await tenant.document.update({
      where: { id: atlas.documents.screens },
      data: { deletedAt: new Date() },
    });
    await tenant.project.update({
      where: { id: gone.id },
      data: { deletedAt: new Date() },
    });

    const result = await f.result(team, { q: '사라진', project: 'ATLAS' });
    expect(result).toEqual({ current: [], others: [] });
  });

  it('다른 팀의 결과는 보이지 않고, 팀원이 아니면 404', async () => {
    const otherTeam = await f.team('다른 팀');
    const outside = await f.project(otherTeam, 'ATLAS');
    await f.anchors(team, atlas.documents.flow, [
      { kind: 'flow_step', label: '비밀 결제 단계' },
    ]);
    await f.anchors(otherTeam, outside.documents.flow, [
      { kind: 'flow_step', label: '비밀 결제 단계' },
    ]);

    const mine = await f.result(otherTeam, { q: '비밀', project: 'ATLAS' });
    expect(
      mine.current.map((hit) => ('documentId' in hit ? hit.documentId : null)),
    ).toEqual([outside.documents.flow]);
    expect(mine.others).toEqual([]);

    const res = await f.search(team, { q: '비밀' }, otherTeam.cookie);
    expect(res.status).toBe(404);
  });

  it('LIKE 특수 문자는 글자 그대로 찾고, 빈 검색어는 400', async () => {
    await f.anchors(team, atlas.documents.prd, [
      { kind: 'requirement', label: '할인율 100% 적용' },
      { kind: 'requirement', label: '할인율 1000 적용' },
    ]);
    const result = await f.result(team, { q: '100%', project: 'ATLAS' });
    expect(result.current).toEqual([
      expect.objectContaining({ label: '할인율 100% 적용' }),
    ]);
    expect((await f.search(team, { q: '  ' })).status).toBe(400);
  });
});
