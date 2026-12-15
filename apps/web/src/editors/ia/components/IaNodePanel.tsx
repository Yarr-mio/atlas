import {
  iaDescendants,
  type IaNodeView,
  IaOrderStep,
  moveIaNodeOrder,
  setIaParent,
  updateIaNode,
} from '@polaris/doc-model';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { IA_KIND_OPTIONS } from '@/editors/ia/lib/ia-kinds';
import { IaNodeLinks } from '@/editors/ia/components/IaNodeLinks';
import { Button, Input, Select, type SelectOption } from '@/ui';

const SECTION_TITLE = 'text-body-sm font-medium text-text';
const TOP_LEVEL = '';
const TOP_LEVEL_LABEL = '최상위';
const NAME_REQUIRED = '항목 이름을 입력하세요';

/** 관련 요구사항 · 정책 · 연결 화면 자리(W08-03에서 채운다) */
function PendingSection({ title, note }: { title: string; note: string }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={SECTION_TITLE}>{title}</h3>
      <p className="rounded-control bg-surface-muted px-3 py-2 text-body-sm text-text-tertiary">
        {note}
      </p>
    </section>
  );
}

/** 상위 항목 고르기(IA-6): 자기 자신 · 하위는 목록에 없다 */
function useParentOptions(node: IaNodeView): SelectOption<string>[] {
  const { nodes } = useIaEditor();
  return useMemo(() => {
    const blocked = iaDescendants(nodes, node.id);
    blocked.add(node.id);
    return [
      { value: TOP_LEVEL, label: TOP_LEVEL_LABEL },
      ...nodes
        .filter((other) => !blocked.has(other.id))
        .map((other) => ({ value: other.id, label: other.title })),
    ];
  }, [nodes, node.id]);
}

/** 이름 칸: 입력 즉시 반영, 더블클릭 · F2 · 새 항목이면 전체 선택(IA-5) */
function NameField({ node }: { node: IaNodeView }) {
  const { doc, undoOrigin, nameFocus } = useIaEditor();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (nameFocus === 0) {
      return undefined;
    }
    // 항목을 누른 캔버스가 노드에 포커스를 둔 뒤에 옮긴다
    const frame = requestAnimationFrame(() => {
      const input = box.current?.querySelector('input');
      input?.focus();
      input?.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [nameFocus, node.id]);
  return (
    <div ref={box}>
      <Input
        label="항목 이름"
        required
        value={node.title}
        error={node.title.trim() === '' ? NAME_REQUIRED : undefined}
        onChange={(event) =>
          updateIaNode(doc, node.id, { title: event.target.value }, undoOrigin)
        }
      />
    </div>
  );
}

/** 연결 화면 자리(IA-4). 화면 연결은 W08-03에서 채운다 */
function LinkedScreen() {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className={SECTION_TITLE}>연결 화면</h3>
      <div className="flex items-center gap-2 rounded-control bg-surface-muted py-1 pr-1 pl-3">
        <span className="min-w-0 flex-1 text-body-sm text-text-tertiary">
          연결된 화면 없음
        </span>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<ExternalLink aria-hidden />}
          disabled
        >
          연결 화면 열기
        </Button>
      </div>
    </section>
  );
}

function OrderButtons({ node }: { node: IaNodeView }) {
  const { doc, undoOrigin } = useIaEditor();
  return (
    <div className="flex gap-2">
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<ArrowUp aria-hidden />}
        disabled={node.index === 0}
        onClick={() =>
          moveIaNodeOrder(doc, node.id, IaOrderStep.Earlier, undoOrigin)
        }
      >
        순서 앞으로
      </Button>
      <Button
        variant="secondary"
        size="sm"
        leadingIcon={<ArrowDown aria-hidden />}
        disabled={node.index >= node.siblingCount - 1}
        onClick={() =>
          moveIaNodeOrder(doc, node.id, IaOrderStep.Later, undoOrigin)
        }
      >
        순서 뒤로
      </Button>
    </div>
  );
}

/** `＋ 하위 항목` · `항목 삭제`(IA-4 · IA-7) */
function NodeActions({ node }: { node: IaNodeView }) {
  const { actions } = useIaEditor();
  return (
    <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-4">
      <Button
        variant="secondary"
        leadingIcon={<Plus aria-hidden />}
        onClick={() => actions.addChild(node.id)}
      >
        하위 항목
      </Button>
      <Button
        variant="danger"
        leadingIcon={<Trash2 aria-hidden />}
        className="ml-auto"
        onClick={() => actions.requestDelete(node.id)}
      >
        항목 삭제
      </Button>
    </div>
  );
}

function NodeBody({ node }: { node: IaNodeView }) {
  const { doc, undoOrigin } = useIaEditor();
  const parents = useParentOptions(node);
  return (
    <div className="flex flex-col gap-5 p-4">
      <PendingSection
        title="관련 요구사항 · 정책"
        note="요구사항 · 정책 연결은 준비 중입니다"
      />
      <NameField node={node} />
      <div className="grid grid-cols-2 gap-3">
        <Select
          label="구분"
          value={node.kind}
          options={IA_KIND_OPTIONS}
          onChange={(kind) => updateIaNode(doc, node.id, { kind }, undoOrigin)}
        />
        <Select
          label="상위 항목"
          value={node.parent ?? TOP_LEVEL}
          options={parents}
          onChange={(parent) =>
            setIaParent(doc, node.id, parent || null, undoOrigin)
          }
        />
      </div>
      <LinkedScreen />
      <section className="flex flex-col gap-1.5">
        <h3 className={SECTION_TITLE}>순서</h3>
        <OrderButtons node={node} />
      </section>
      <IaNodeLinks node={node} />
      <NodeActions node={node} />
    </div>
  );
}

/** 항목 패널(IA-4). 입력은 즉시 반영되고 팀원이 고친 값도 바로 보인다(IA-13) */
export function IaNodePanel({ node }: { node: IaNodeView }) {
  return <NodeBody key={node.id} node={node} />;
}
