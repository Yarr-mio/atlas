import type { DevDocCommonDoc } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { CommonDocIcon } from '@/features/dev-docs/common/components/CommonDocIcon';
import {
  devDocLink,
  type DevDocsParams,
  newDevDocLink,
} from '@/features/dev-docs/lib/links';
import {
  TREE_DOC_CLASS,
  TREE_HEAD_CLASS,
  TREE_INDENT,
} from '@/features/dev-docs/lib/tree-classes';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NEW_COMMON_LABEL = '새 공통 문서';

export interface CommonDocsSectionProps {
  params: DevDocsParams;
  /** 고정 4종 → 자유 문서 순(서버 순서 그대로) */
  docs: readonly DevDocCommonDoc[];
}

/**
 * 사이드바 공통 문서 묶음(D-14 · D16): 트리 맨 위, 레포 필터와 관계없이 늘 보인다.
 * 담당 아바타는 보이지 않는다(D-15). 머리의 `＋`는 위치가 공통 문서인 새 문서 창(D03)을 연다
 */
export function CommonDocsSection({ params, docs }: CommonDocsSectionProps) {
  return (
    <section aria-label="공통 문서" className="mt-2 flex flex-col">
      <div className="flex items-center justify-between pr-1">
        <h3 className={TREE_HEAD_CLASS}>공통 문서</h3>
        <Link
          {...newDevDocLink(params, true)}
          aria-label={NEW_COMMON_LABEL}
          title={NEW_COMMON_LABEL}
          className={cx(
            FOCUS_RING,
            'inline-flex size-7 items-center justify-center rounded-control text-icon hover:bg-surface-hover [&_svg]:size-4',
          )}
        >
          <Plus aria-hidden />
        </Link>
      </div>
      <ul className="flex flex-col">
        {docs.map((doc) => (
          <li key={doc.id}>
            <Link
              {...devDocLink(params, doc.id)}
              className={cx(TREE_DOC_CLASS, TREE_INDENT.folder)}
            >
              <CommonDocIcon kind={doc.kind} />
              <span className="min-w-0 flex-1 truncate">{doc.fileName}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
