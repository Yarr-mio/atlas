import type { PendingInboxMail } from '@/modules/inbox-mail/inbox-mail-store.ts';

/** 한 사람 · 한 종류 · 한 원천의 행 묶음. 메일은 묶음마다 1통 (3절 · CD-21) */
export interface InboxMailGroup {
  first: PendingInboxMail;
  ids: string[];
}

function groupKey(item: PendingInboxMail): string {
  return [item.recipientId, item.kind, item.sourceId].join(':');
}

export function groupBySource(items: PendingInboxMail[]): InboxMailGroup[] {
  const groups = new Map<string, InboxMailGroup>();
  for (const item of items) {
    const key = groupKey(item);
    const group = groups.get(key);
    if (group) {
      group.ids.push(item.id);
    } else {
      groups.set(key, { first: item, ids: [item.id] });
    }
  }
  return [...groups.values()];
}
