import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { IaLinkPanel } from '@/editors/ia/components/IaLinkPanel';
import { IaNodePanel } from '@/editors/ia/components/IaNodePanel';
import { RightPanel } from '@/shared/right-panel';

export interface IaPanelProps {
  /** 고른 항목 또는 이동 연결. 둘 다 아니면 패널을 닫는다 */
  selectedId: string | null;
  onClose: () => void;
}

/** 오른쪽 패널(IA-4 · IA-9). 항목 패널 머리는 흐름 단계 패널처럼 "관련 요구사항 · 정책". 캔버스를 덮지 않고 폭을 줄인다 */
export function IaPanel({ selectedId, onClose }: IaPanelProps) {
  const { nodeById, links } = useIaEditor();
  const node = selectedId === null ? undefined : nodeById.get(selectedId);
  if (node) {
    return (
      <RightPanel title="관련 요구사항 · 정책" onClose={onClose}>
        <IaNodePanel node={node} />
      </RightPanel>
    );
  }
  const link = links.find((item) => item.id === selectedId);
  if (link) {
    return (
      <RightPanel title="이동 연결" onClose={onClose}>
        <IaLinkPanel link={link} onDeleted={onClose} />
      </RightPanel>
    );
  }
  return null;
}
