import type { ApiMethod } from '@polaris/schema';
import { METHOD_TONE } from '@/editors/api-spec/lib/api-labels';
import { Badge } from '@/ui';

export function MethodBadge({ method }: { method: ApiMethod }) {
  return (
    <Badge tone={METHOD_TONE[method]} className="px-2">
      {method.toUpperCase()}
    </Badge>
  );
}
