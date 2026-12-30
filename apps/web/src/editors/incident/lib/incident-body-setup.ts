import { QA_INCIDENT_FIELD_NODE } from '@polaris/schema';
import type { BlockEditorSetup } from '@/editors/blocks';
import { fieldPanelPlugin } from '@/editors/incident/lib/field-panel-plugin';
import { FieldView } from '@/editors/incident/lib/field-view';
import { incidentHints } from '@/editors/incident/lib/incident-hint';
import { timeCellPlugin } from '@/editors/incident/lib/time-cell-plugin';
import { webLinkPlugin } from '@/editors/incident/lib/web-link-plugin';
import { incidentSchema } from '@/editors/incident/lib/incident-schema';
import { type ImageTools, prdBodySetup } from '@/editors/prd';

/** PRD 본문 설정에 템플릿 안내와 칸을 더함 */
export function incidentBodySetup(tools: () => ImageTools): BlockEditorSetup {
  const base = prdBodySetup('', tools);
  return {
    ...base,
    schema: incidentSchema,
    hintsOf: incidentHints,
    plugins: [
      ...(base.plugins ?? []),
      fieldPanelPlugin(),
      timeCellPlugin(),
      webLinkPlugin(),
    ],
    viewProps: {
      ...base.viewProps,
      nodeViews: {
        ...base.viewProps?.nodeViews,
        [QA_INCIDENT_FIELD_NODE]: (node) => new FieldView(node),
      },
    },
  };
}
