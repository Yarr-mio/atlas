import { z } from 'zod';
import { DevDocPerson } from './dev-doc.ts';
import { FixedDocItemKind } from './link.ts';
import { LinkTargetRef } from './link-target.ts';

/** FR · 화면에 잇는 공통 문서 항목(CD-8): API 명세의 엔드포인트 · ERD의 테이블 */
export const ContractKind = FixedDocItemKind.extract(['endpoint', 'erd_table']);
export type ContractKind = z.infer<typeof ContractKind>;

/** 엔드포인트 · 테이블 하나. 이름은 `POST /saves` · `saved_posting` */
export const ContractTarget = LinkTargetRef.extend({
  kind: ContractKind,
  label: z.string(),
  /** 그 공통 문서 */
  devDocId: z.uuid(),
});
export type ContractTarget = z.infer<typeof ContractTarget>;

/** 고르기 · 칩에 쓰는 항목. 지운 항목도 마지막 이름으로 남는다("대상 삭제됨") */
export const ContractItem = ContractTarget.pick({
  itemKey: true,
  kind: true,
  label: true,
}).extend({
  /** 이을 때 확인값(link.acknowledged_hash)의 처음 값으로 넣는다 */
  contentHash: z.string(),
  deleted: z.boolean(),
});
export type ContractItem = z.infer<typeof ContractItem>;

/** API 명세 · ERD 한 장과 그 담당 · 항목 */
export const ContractDoc = z.object({
  documentId: z.uuid(),
  devDocId: z.uuid(),
  title: z.string(),
  owners: z.array(DevDocPerson),
  items: z.array(ContractItem),
});
export type ContractDoc = z.infer<typeof ContractDoc>;

export const ContractDocList = z.object({ docs: z.array(ContractDoc) });
export type ContractDocList = z.infer<typeof ContractDocList>;
