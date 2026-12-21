import type { DevDocProperties } from '@polaris/schema';

const FENCE = '---';

type Scalar = string | null;
type Value = Scalar | readonly string[];

/** YAML 값. 문자열은 JSON 따옴표 문자열(YAML 큰따옴표 스칼라와 같다)로 써서 콜론 · # 같은 글자를 안전하게 둔다 */
function yamlValue(value: Value): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  return `[${value.map((item) => JSON.stringify(item)).join(', ')}]`;
}

/**
 * 내보내기 frontmatter(D-3): 경로에서 나오는 시스템 속성 + 자유 속성.
 * 브랜치 폴더 문서는 project · repository · branch · category · date, 공통 문서는 project · kind · date.
 * 담당은 속성이 아니라 넣지 않는다
 */
export function devDocFrontmatter(
  projectKey: string,
  properties: DevDocProperties,
): string {
  const system: [string, Value][] =
    properties.branch === null || properties.category === null
      ? [['kind', properties.kind]]
      : [
          ['repository', properties.repository?.fullName ?? null],
          ['branch', properties.branch.name],
          ['category', properties.category],
        ];
  const fields: [string, Value][] = [
    ['project', projectKey],
    ...system,
    ['date', properties.date],
    ...(properties.statusApplies
      ? [['status', properties.status] as [string, Value]]
      : []),
    ['tags', properties.tags],
  ];
  const lines = fields.map(([key, value]) => `${key}: ${yamlValue(value)}`);
  return [FENCE, ...lines, FENCE, ''].join('\n');
}
