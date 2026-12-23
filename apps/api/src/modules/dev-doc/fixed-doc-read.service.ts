import { Inject, Injectable } from '@nestjs/common';
import { type FixedDocRender, readFixedDocRender } from '@polaris/doc-model';
import {
  type FixedDevDocKind,
  type FixedDocFilter,
  FixedDocOutlineEntry,
  type ProjectParam,
} from '@polaris/schema';
import { z } from 'zod';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';

const Outline = z.array(FixedDocOutlineEntry);
/** 한 번도 저장하지 않은 고정 문서 */
const EMPTY_RENDER: FixedDocRender = { content: '', outline: [] };

export interface FixedDocReading {
  markdown: string;
  /** 전체가 커서 목차만 담았으면 true */
  outlineOnly: boolean;
}

/** 공통 고정 문서의 AI용 Markdown 읽기(CM-3 · 6절). 화면에는 쓰지 않고 MCP 읽기 도구(W14)가 부른다 */
@Injectable()
export class FixedDocReadService {
  private readonly scope: DevDocScope;

  constructor(@Inject(DevDocScope) scope: DevDocScope) {
    this.scope = scope;
  }

  /** 팀원이 아니거나 없는 프로젝트면 404. 필터(태그 · 레포 · 테이블 이름)에 맞는 절만 담는다 */
  async read(
    userId: string,
    params: ProjectParam,
    kind: FixedDevDocKind,
    filter?: FixedDocFilter,
  ): Promise<FixedDocReading> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const row = await tenant.documentRender.findFirst({
      where: { document: { projectId: project.id, devDoc: { kind } } },
      select: { content: true, outline: true },
    });
    const render = row
      ? { content: row.content, outline: Outline.parse(row.outline) }
      : EMPTY_RENDER;
    return readFixedDocRender(kind, render, filter);
  }
}
