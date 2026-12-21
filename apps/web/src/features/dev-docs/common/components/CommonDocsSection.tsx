import type { DevDocCommonDoc } from '@polaris/schema';
import { Link, useNavigate } from '@tanstack/react-router';
import { BookMarked, Plus } from 'lucide-react';
import { useState } from 'react';
import { CommonDocIcon } from '@/features/dev-docs/common/components/CommonDocIcon';
import { NewCommonDocDialog } from '@/features/dev-docs/common/components/NewCommonDocDialog';
import { devDocLink, type DevDocsParams } from '@/features/dev-docs/lib/links';
import {
  TREE_DOC_CLASS,
  TREE_HEAD_CLASS,
  TREE_INDENT,
} from '@/features/dev-docs/lib/tree-classes';
import { cx, IconButton } from '@/ui';

export interface CommonDocsSectionProps {
  params: DevDocsParams;
  /** 고정 4종 → 자유 문서 순(서버 순서 그대로) */
  docs: readonly DevDocCommonDoc[];
}

/**
 * 사이드바 공통 문서 묶음(D-14 · D16): 트리 맨 위, 레포 필터와 관계없이 늘 보인다.
 * 담당 아바타는 보이지 않는다(D-15). 머리의 `+`로 자유 문서를 만든다
 */
export function CommonDocsSection({ params, docs }: CommonDocsSectionProps) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  return (
    <section aria-label="공통 문서" className="mt-2 flex flex-col">
      <div className="flex items-center justify-between pr-1">
        <h3 className={TREE_HEAD_CLASS}>
          <BookMarked aria-hidden />
          공통 문서
        </h3>
        <IconButton
          label="새 공통 문서"
          icon={<Plus />}
          variant="ghost"
          size="sm"
          onClick={() => setCreating(true)}
        />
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
      <NewCommonDocDialog
        ws={params.ws}
        projectKey={params.projectKey}
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(devDocId) => {
          void navigate(devDocLink(params, devDocId));
        }}
      />
    </section>
  );
}
