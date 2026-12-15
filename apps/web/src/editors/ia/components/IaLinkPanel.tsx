import {
  deleteIaLink,
  type IaLinkView,
  updateIaLink,
} from '@polaris/doc-model';
import { Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { IA_DIRECTION_OPTIONS } from '@/editors/ia/lib/ia-kinds';
import { Button, Input, Select, type SelectOption } from '@/ui';

function DeleteLink({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const { doc, undoOrigin } = useIaEditor();
  return (
    <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
      <Button
        variant="danger"
        leadingIcon={<Trash2 aria-hidden />}
        className="self-start"
        onClick={() => {
          if (deleteIaLink(doc, id, undoOrigin)) {
            onDeleted();
          }
        }}
      >
        연결 삭제
      </Button>
      <p className="text-caption text-text-tertiary">
        Delete 키와 같다. 연결된 두 항목은 그대로 남는다.
      </p>
    </div>
  );
}

/** 이동 연결 패널(IA-9, C08 관계선 패널 형식): 이름 · 방향 · 출발 · 도착 · `연결 삭제` */
function LinkBody({
  link,
  onDeleted,
}: {
  link: IaLinkView;
  onDeleted: () => void;
}) {
  const { doc, undoOrigin, nodes } = useIaEditor();
  const ends = useMemo<SelectOption<string>[]>(
    () => nodes.map((node) => ({ value: node.id, label: node.title })),
    [nodes],
  );
  const without = (id: string) => ends.filter((end) => end.value !== id);
  return (
    <div className="flex flex-col gap-5 p-4">
      <Input
        label="연결 이름"
        value={link.title}
        placeholder="예: 저장"
        onChange={(event) =>
          updateIaLink(doc, link.id, { title: event.target.value }, undoOrigin)
        }
      />
      <Select
        label="방향"
        value={link.direction}
        options={IA_DIRECTION_OPTIONS}
        onChange={(direction) =>
          updateIaLink(doc, link.id, { direction }, undoOrigin)
        }
      />
      <Select
        label="출발"
        value={link.from}
        options={without(link.to)}
        onChange={(from) => updateIaLink(doc, link.id, { from }, undoOrigin)}
      />
      <Select
        label="도착"
        value={link.to}
        options={without(link.from)}
        onChange={(to) => updateIaLink(doc, link.id, { to }, undoOrigin)}
      />
      <DeleteLink id={link.id} onDeleted={onDeleted} />
    </div>
  );
}

export function IaLinkPanel({
  link,
  onDeleted,
}: {
  link: IaLinkView;
  onDeleted: () => void;
}) {
  return <LinkBody key={link.id} link={link} onDeleted={onDeleted} />;
}
