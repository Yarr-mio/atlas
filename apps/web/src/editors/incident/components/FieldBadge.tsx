import {
  type QaIncidentFieldAttrs,
  QaIncidentFieldKind,
  qaIncidentFieldText,
} from '@polaris/schema';
import {
  FIELD_EMPTY_LABEL,
  fieldTone,
} from '@/editors/incident/lib/field-tone';
import { httpHref } from '@/shared/http-href';
import { Badge } from '@/ui';

/** 읽기 전용 화면의 칸, URL은 누르면 열림 */
export function FieldBadge({ attrs }: { attrs: QaIncidentFieldAttrs }) {
  const badge = (
    <Badge tone={fieldTone(attrs)}>
      {qaIncidentFieldText(attrs) || FIELD_EMPTY_LABEL[attrs.kind]}
    </Badge>
  );
  const href =
    attrs.kind === QaIncidentFieldKind.enum.url ? httpHref(attrs.value) : null;
  return href ? (
    <a href={href} target="_blank" rel="noreferrer">
      {badge}
    </a>
  ) : (
    badge
  );
}
