import { Injectable } from '@nestjs/common';
import type { InboxKind } from '@polaris/schema';
import type { PendingInboxMail } from '@/modules/inbox-mail/inbox-mail-store.ts';

/** 메일 제목 · 글 본문 */
export interface InboxMailContent {
  subject: string;
  text: string;
}

export type InboxMailTemplate = (item: PendingInboxMail) => InboxMailContent;

/** 받은함 kind별 메일 템플릿 등록표. 메일을 보내는 kind의 모듈(W12)이 등록한다 */
@Injectable()
export class InboxMailTemplates {
  private readonly templates = new Map<InboxKind, InboxMailTemplate>();

  register(kind: InboxKind, template: InboxMailTemplate): void {
    if (this.templates.has(kind)) {
      throw new Error(`받은함 메일 템플릿이 이미 있습니다: ${kind}`);
    }
    this.templates.set(kind, template);
  }

  /** 등록되지 않은 kind면 null */
  compose(item: PendingInboxMail): InboxMailContent | null {
    return this.templates.get(item.kind)?.(item) ?? null;
  }
}
