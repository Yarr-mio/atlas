import type { DocumentContent } from '@polaris/schema';
import { environmentOf } from './environment-view.ts';
import { live } from './fixed-doc-items.ts';
import {
  labelled,
  oneLine,
  parts,
  type RenderSection,
} from './fixed-doc-markdown.ts';

const RUNBOOK_TITLE = '실행 · 배포 절차';

/** 환경 · 환경 변수 하나가 절 하나, 끝에 실행 · 배포 절차 글. 값은 문서에 없다 */
export function environmentSections({
  items,
  markdown = '',
}: DocumentContent): RenderSection[] {
  const { environments, envVars } = environmentOf(items);
  return [
    ...live(environments).map((environment) => ({
      itemKey: environment.id,
      name: environment.name,
      lines: [
        parts('환경', environment.url),
        labelled('배포:', oneLine(environment.deployMethod)),
      ],
    })),
    ...live(envVars).map((envVar) => ({
      itemKey: envVar.id,
      name: envVar.name,
      repoAlias: envVar.repoAlias,
      lines: [
        parts(
          '환경 변수',
          envVar.required ? '필수' : '선택',
          envVar.secret ? '비밀(값은 저장하지 않음)' : null,
          labelled('repo', envVar.repoAlias),
        ),
        oneLine(envVar.description),
        labelled('예시:', oneLine(envVar.example)),
      ],
    })),
    { itemKey: null, name: RUNBOOK_TITLE, lines: [markdown.trim()] },
  ];
}
