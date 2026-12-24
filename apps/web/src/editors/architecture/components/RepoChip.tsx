import { useArchitectureEditor } from '@/editors/architecture/hooks/architecture-context';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 노드의 레포 칩. 누르면 문서 트리를 그 레포로 거른다. 프로젝트에서 지운 레포는 글자만 보인다 */
export function RepoChip({ alias }: { alias: string }) {
  const { repos, onRepoToggle } = useArchitectureEditor();
  const repo = repos.find((each) => each.alias === alias);
  if (!repo) {
    return <Badge tone="outline">{alias}</Badge>;
  }
  return (
    <button
      type="button"
      aria-pressed={repo.filtered}
      aria-label={`${alias} 레포로 문서 거르기`}
      title={`${alias} 레포로 문서 거르기`}
      onClick={(event) => {
        event.stopPropagation();
        onRepoToggle(alias);
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      className={cx('nodrag nopan inline-flex rounded-full', FOCUS_RING)}
    >
      <Badge tone={repo.filtered ? 'info' : 'outline'}>{alias}</Badge>
    </button>
  );
}
