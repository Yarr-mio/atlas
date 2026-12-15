import type { IaNodeView } from '@polaris/doc-model';
import { ChevronRight, Plus } from 'lucide-react';
import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { IA_DIRECTION_LABEL } from '@/editors/ia/lib/ia-kinds';
import { Button } from '@/ui';

const NO_NAME = '이름 없음';

/** 항목에서 출발하는 이동 연결 목록과 `＋ 추가`(IA-4 · IA-8). 누르면 그 연결을 고른다 */
export function IaNodeLinks({ node }: { node: IaNodeView }) {
  const { links, nodeById, actions } = useIaEditor();
  const own = links.filter((link) => link.from === node.id);
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <h3 className="text-body-sm font-medium text-text">이동 연결</h3>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Plus aria-hidden />}
          aria-label="이동 연결 추가"
          onClick={() => actions.linkFrom(node.id)}
        >
          추가
        </Button>
      </div>
      {own.map((link) => (
        <button
          key={link.id}
          type="button"
          onClick={() => actions.select(link.id)}
          className="flex flex-col items-start gap-0.5 rounded-control border border-border px-3 py-2 text-left hover:bg-surface-hover"
        >
          <span className="flex items-center gap-1 text-body-sm font-medium">
            <ChevronRight aria-hidden className="size-3.5" />
            {nodeById.get(link.to)?.title} ·{' '}
            {IA_DIRECTION_LABEL[link.direction]}
          </span>
          <span className="text-caption text-text-secondary">
            {link.title || NO_NAME}
          </span>
        </button>
      ))}
    </section>
  );
}
