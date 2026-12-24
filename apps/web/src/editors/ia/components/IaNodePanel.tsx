import {
  iaDescendants,
  type IaNodeView,
  IaOrderStep,
  moveIaNodeOrder,
  setIaParent,
  updateIaNode,
} from '@polaris/doc-model';
import { PlanningKind } from '@polaris/schema';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { IA_KIND_LABEL, IA_KIND_OPTIONS } from '@/editors/ia/lib/ia-kinds';
import { IaNodeLinks } from '@/editors/ia/components/IaNodeLinks';
import {
  LinkSource,
  LinkSourceSummary,
  ScreenSlot,
  useFollow,
  useScreenSlot,
} from '@/editors/links';
import { ItemLinks } from '@/editors/links/panel';
import { Button, Input, Select, type SelectOption } from '@/ui';

const SECTION_TITLE = 'text-body-sm font-medium text-text';
const TOP_LEVEL = '';
const TOP_LEVEL_LABEL = '최상위';
const NAME_REQUIRED = '항목 이름을 입력하세요';
const NOT_LINKED = '';
const NOT_LINKED_LABEL = '연결 없음';
const DELETED_SCREEN = '삭제된 화면';
const SOURCE_KIND = 'IA 항목';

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

/**
 * 연결 화면(IA-4 · IA-10): 화면 설계의 화면 하나와 잇는다(화면으로 가는 추적 연결). 지운 화면이면 "삭제된 화면".
 * `연결 화면 열기`는 그 화면을 디자인 캔버스에서 고른다
 */
function LinkedScreen({ node }: { node: IaNodeView }) {
  const { doc, undoOrigin, screens } = useIaEditor();
  const { linked, choose } = useScreenSlot({
    doc,
    undoOrigin,
    itemId: node.id,
    source: screens,
    slot: ScreenSlot.Screen,
  });
  const follow = useFollow();
  const options = useMemo<SelectOption<string>[]>(
    () => [
      { value: NOT_LINKED, label: NOT_LINKED_LABEL },
      ...(linked && !linked.live
        ? [{ value: linked.id, label: DELETED_SCREEN }]
        : []),
      ...(screens?.screens ?? []).map((screen) => ({
        value: screen.id,
        label: screen.label,
      })),
    ],
    [linked, screens],
  );
  return (
    <div className="flex items-end gap-2">
      <div className="min-w-0 flex-1">
        <Select
          label="연결 화면"
          value={linked?.id ?? NOT_LINKED}
          options={options}
          onChange={(value) => choose(value || null)}
          disabled={!screens}
        />
      </div>
      <Button
        variant="secondary"
        leadingIcon={<ExternalLink aria-hidden />}
        disabled={!follow || !linked?.live}
        onClick={() =>
          linked &&
          follow?.({
            documentKind: PlanningKind.enum.screens,
            itemKey: linked.id,
          })
        }
      >
        연결 화면 열기
      </Button>
    </div>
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

/** 항목 편집 절(IA-4): 이름 · 구분 · 상위 · 연결 화면 · 순서 · 이동 연결 · `＋ 하위 항목` · 삭제 */
function NodeFields({ node }: { node: IaNodeView }) {
  const { doc, undoOrigin } = useIaEditor();
  const parents = useParentOptions(node);
  return (
    <section className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>항목 편집</h3>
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
      <LinkedScreen node={node} />
      <section className="flex flex-col gap-1.5">
        <h3 className={SECTION_TITLE}>순서</h3>
        <OrderButtons node={node} />
      </section>
      <IaNodeLinks node={node} />
      <NodeActions node={node} />
    </section>
  );
}

function NodeBody({ node }: { node: IaNodeView }) {
  const { doc, undoOrigin } = useIaEditor();
  return (
    <>
      <LinkSourceSummary
        kind={SOURCE_KIND}
        name={`${IA_KIND_LABEL[node.kind]} · ${node.title}`}
      />
      <ItemLinks doc={doc} source={node.id} undoOrigin={undoOrigin} />
      <NodeFields node={node} />
    </>
  );
}

/**
 * 항목 패널(IA-4 · C02, 흐름 단계 패널 C04와 같은 틀): 출발 항목 → 관련 요구사항 · 정책 연결 절(9절) → 항목 편집 절.
 * 입력은 즉시 반영되고 팀원이 고친 값도 바로 보인다(IA-13)
 */
export function IaNodePanel({ node }: { node: IaNodeView }) {
  return (
    <LinkSource itemId={node.id}>
      <NodeBody key={node.id} node={node} />
    </LinkSource>
  );
}
