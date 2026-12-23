import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  ensureSchemaVersion,
  type FixedDocEdit,
} from '@polaris/doc-model';
import * as Y from 'yjs';
import type { CanvasPoint } from '@/editors/canvas';

export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(`거부된 명령: ${edit.reason}`);
  }
  return edit.id;
}

export function newErdDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

/** D13의 테이블 자리(56% 배율을 100%로 되돌린 px) */
const USER_AT = { x: 0, y: 0 };
const POSTING_AT = { x: 830, y: 0 };
const SAVED_AT = { x: 415, y: 290 };

/** 피그마 D13의 테이블 셋 · 관계 둘 */
export function seedErd(doc: Y.Doc) {
  const table = (name: string, at: CanvasPoint) =>
    idOf(addErdTable(doc, { name }, at));
  const column = (parent: string, name: string, cells = {}) =>
    idOf(addErdColumn(doc, { parent, name, ...cells }));
  const uuid = { dataType: 'uuid' };
  const user = table('user', USER_AT);
  const posting = table('posting', POSTING_AT);
  const saved = table('saved_posting', SAVED_AT);
  const userId = column(user, 'id', { ...uuid, pk: true });
  const email = column(user, 'email');
  const name = column(user, 'name');
  const postingId = column(posting, 'id', { ...uuid, pk: true });
  column(posting, 'title');
  column(posting, 'company');
  column(posting, 'deadline', { dataType: 'date', nullable: true });
  column(saved, 'id', { ...uuid, pk: true });
  const savedUser = column(saved, 'user_id', uuid);
  const savedPosting = column(saved, 'posting_id', uuid);
  column(saved, 'memo', { nullable: true });
  column(saved, 'created_at', { dataType: 'timestamp' });
  const byUser = idOf(addErdRelation(doc, { from: userId, to: savedUser }));
  const byPosting = idOf(
    addErdRelation(doc, { from: postingId, to: savedPosting }),
  );
  return {
    tables: { user, posting, saved },
    columns: { userId, email, name, postingId, savedUser, savedPosting },
    relations: { byUser, byPosting },
  };
}
