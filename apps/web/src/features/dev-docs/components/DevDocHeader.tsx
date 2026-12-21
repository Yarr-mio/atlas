import { type DevDocHead } from '@polaris/schema';
import { FolderGit2 } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  devDocPathSegments,
  NO_REPOSITORY_LABEL,
} from '@/features/dev-docs/lib/path';

export interface DevDocHeaderProps {
  head: DevDocHead;
  /** 레포가 2개 이상이면 경로 앞에 별칭을 붙인다(D-2 · Q8) */
  split: boolean;
  /** 오른쪽 위 버튼 자리(내보내기 등) */
  actions?: ReactNode;
}

/** 레포 줄: 레포 · 브랜치. 공통 문서는 레포 · 브랜치에 속하지 않아 그리지 않는다 */
function RepositoryLine({
  head,
  branch,
}: {
  head: DevDocHead;
  branch: NonNullable<DevDocHead['branch']>;
}) {
  return (
    <p
      aria-label="레포"
      className="flex items-center gap-1.5 text-body-sm text-text-secondary [&_svg]:size-4 [&_svg]:text-icon"
    >
      <FolderGit2 aria-hidden />
      {head.repository ? (
        <>
          <span className="font-medium text-text">{head.repository.alias}</span>
          <span>{head.repository.fullName}</span>
        </>
      ) : (
        <span>{NO_REPOSITORY_LABEL}</span>
      )}
      <span aria-hidden>·</span>
      <span>{branch.name}</span>
    </p>
  );
}

/** 문서 머리: 경로 줄 · 파일명 · 레포 줄(D01 DevDocHeader, 공통 문서는 `Tab=공통 문서`라 레포 줄 없음). 속성 패널 · 사람용/AI용 탭은 뒤 작업 */
export function DevDocHeader({ head, split, actions }: DevDocHeaderProps) {
  return (
    <header className="flex flex-col gap-1 border-b border-border-subtle bg-surface px-8 pt-6 pb-4">
      <p aria-label="문서 경로" className="text-caption text-text-tertiary">
        {devDocPathSegments(head, split).join(' / ')}
      </p>
      <div className="flex items-start gap-3">
        <h1 className="flex-1 text-h1 font-semibold break-all text-text">
          {head.fileName}
        </h1>
        {actions}
      </div>
      {head.branch && <RepositoryLine head={head} branch={head.branch} />}
    </header>
  );
}
