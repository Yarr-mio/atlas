import {
  type ScreenNodeView,
  screenClickAction,
  screenFrameOf,
  selectStoryboardFrames,
} from '@polaris/doc-model';
import {
  PANEL_SECTION,
  PANEL_SECTION_TITLE,
} from '@/editors/design-canvas/panel/components/PanelSections';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { useScreenWriter } from '@/editors/design-canvas/panel/hooks/use-screen-writer';
import {
  clickOf,
  clickOptions,
  clickValue,
} from '@/editors/design-canvas/panel/lib/click-options';
import { Select } from '@/ui';

const LABEL = '클릭 동작';

/** 클릭 동작(CV-32): 프레임 안 요소만. 프레임 밖이면 안내 */
export function ClickActionSection({ node }: { node: ScreenNodeView }) {
  const { nodes } = useScreenPanel();
  const write = useScreenWriter(node.id);
  if (!screenFrameOf(nodes, node.id)) {
    return (
      <section aria-label={LABEL} className={PANEL_SECTION}>
        <h3 className={PANEL_SECTION_TITLE}>{LABEL}</h3>
        <p className="text-body-sm text-text-tertiary">
          레이어를 프레임 안에 놓으면 클릭 동작을 연결할 수 있습니다
        </p>
      </section>
    );
  }
  return (
    <section className={PANEL_SECTION}>
      <Select
        label={LABEL}
        value={clickValue(screenClickAction(nodes, node.id))}
        options={clickOptions(selectStoryboardFrames(nodes))}
        onChange={(value) => write.click(clickOf(value))}
      />
    </section>
  );
}
