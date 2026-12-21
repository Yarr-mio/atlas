import { Inject, Injectable } from '@nestjs/common';
import {
  type DevDocExport,
  type DevDocExportQuery,
  type DevDocParam,
  MarkdownVariant,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import { devDocFrontmatter } from '@/modules/dev-doc/dev-doc-frontmatter.ts';
import {
  findRow,
  toProperties,
} from '@/modules/dev-doc/dev-doc-properties.service.ts';
import {
  devDocNotFound,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';

const VARIANT_NOT_FOUND = '이 문서에는 고른 본문이 없습니다.';
const MARKDOWN_EXTENSION = '.md';
/** AI용 파일은 사람용과 같은 폴더에 둬도 겹치지 않게 이름을 가른다 */
const FILE_SUFFIX: Readonly<Record<MarkdownVariant, string>> = {
  human: '',
  agent: '.ai',
};

/** Markdown 내보내기(D-11): 본문 사본(document_content.markdown) 앞에 속성 frontmatter(D-3) */
@Injectable()
export class DevDocExportService {
  private readonly scope: DevDocScope;

  constructor(@Inject(DevDocScope) scope: DevDocScope) {
    this.scope = scope;
  }

  async export(
    userId: string,
    params: DevDocParam,
    { variant }: DevDocExportQuery,
  ): Promise<DevDocExport> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const row = await findRow(tenant, project.id, params.devDocId);
    if (!row) {
      throw devDocNotFound();
    }
    const document = await tenant.document.findFirst({
      where: { devDocId: row.id, variant, deletedAt: null },
      select: { content: { select: { markdown: true } } },
    });
    if (!document) {
      throw notFoundError(VARIANT_NOT_FOUND);
    }
    const frontmatter = devDocFrontmatter(project.key, toProperties(row));
    return {
      fileName: `${row.fileName}${FILE_SUFFIX[variant]}${MARKDOWN_EXTENSION}`,
      markdown: `${frontmatter}${document.content?.markdown ?? ''}`,
    };
  }
}
