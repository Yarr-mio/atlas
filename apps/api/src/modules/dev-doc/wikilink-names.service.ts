import { Inject, Injectable } from '@nestjs/common';
import { markdownHeadingTitles } from '@polaris/doc-model';
import {
  FIXED_DEV_DOC_KINDS,
  type ProjectParam,
  type WikilinkNames,
} from '@polaris/schema';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';

/** 공통 고정 문서의 위키링크 대상 이름(CM-4). 편집 화면이 끊긴 링크를 판정한다 */
@Injectable()
export class WikilinkNamesService {
  private readonly scope: DevDocScope;

  constructor(@Inject(DevDocScope) scope: DevDocScope) {
    this.scope = scope;
  }

  async list(userId: string, params: ProjectParam): Promise<WikilinkNames> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const documents = await tenant.document.findMany({
      where: {
        projectId: project.id,
        devDoc: { kind: { in: [...FIXED_DEV_DOC_KINDS] } },
      },
      select: {
        devDoc: { select: { fileName: true } },
        content: { select: { markdown: true } },
        anchors: { where: { deleted: false }, select: { label: true } },
      },
    });
    return {
      docs: documents.flatMap(({ devDoc, content, anchors }) =>
        devDoc === null
          ? []
          : [
              {
                fileName: devDoc.fileName,
                names: [
                  ...new Set([
                    ...anchors.map(({ label }) => label),
                    ...markdownHeadingTitles(content?.markdown ?? ''),
                  ]),
                ],
              },
            ],
      ),
    };
  }
}
