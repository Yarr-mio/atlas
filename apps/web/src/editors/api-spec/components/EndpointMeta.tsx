import {
  type ApiEndpointView,
  setApiEndpointTag,
  updateApiEndpoint,
} from '@polaris/doc-model';
import { BadgeMenu } from '@/editors/api-spec/components/BadgeMenu';
import { PickerPopover } from '@/editors/api-spec/components/PickerPopover';
import { SearchList } from '@/editors/api-spec/components/SearchList';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import {
  AUTH_OPTIONS,
  STATUS_OPTIONS,
  STATUS_TONE,
} from '@/editors/api-spec/lib/api-labels';
import { tagsOf } from '@/editors/api-spec/lib/endpoint-groups';
import { Badge, cx, type SelectOption } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NO_REPO: SelectOption<string> = { value: '', label: '레포 없음' };

/** 고른 태그. 여러 개를 켜고 끄거나 새로 적는다 */
function TagPicker({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin, spec } = useApiSpec();
  const { id, tags } = endpoint;
  const text = tags.length === 0 ? '＋ 태그' : tags.join(', ');
  return (
    <PickerPopover
      label="태그"
      trigger={(props) => (
        <button
          type="button"
          aria-label={`태그: ${tags.length === 0 ? '없음' : text}`}
          className={cx('flex min-w-0 rounded-full', FOCUS_RING)}
          {...props}
        >
          <Badge className="max-w-60 px-2">
            <span className="truncate">{text}</span>
          </Badge>
        </button>
      )}
    >
      {() => (
        <SearchList
          label="태그 찾기"
          placeholder="태그 찾기 · 새 태그 적기"
          empty="적은 태그가 없습니다."
          options={tagsOf(spec.endpoints).map((tag) => ({
            value: tag,
            label: tag,
            selected: tags.includes(tag),
          }))}
          createLabel={(tag) => `"${tag}" 태그 추가`}
          onPick={(tag) =>
            setApiEndpointTag(
              doc,
              id,
              { tag, on: !tags.includes(tag) },
              undoOrigin,
            )
          }
        />
      )}
    </PickerPopover>
  );
}

/** 상태 · 인증 · 레포 · 태그 배지 줄(D12) */
export function EndpointMeta({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin, repoAliases } = useApiSpec();
  const { id, status, auth, repoAlias } = endpoint;
  const update = (patch: Parameters<typeof updateApiEndpoint>[2]) =>
    updateApiEndpoint(doc, id, patch, undoOrigin);
  // 지운 레포의 별칭도 문서에 남으므로 고른 값은 늘 목록에 둔다
  const aliases = new Set([
    ...repoAliases,
    ...(repoAlias === null ? [] : [repoAlias]),
  ]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BadgeMenu
        label="상태"
        value={status}
        options={STATUS_OPTIONS}
        tone={STATUS_TONE[status]}
        dot
        onChange={(next) => update({ status: next })}
      />
      <BadgeMenu
        label="인증"
        value={auth}
        options={AUTH_OPTIONS}
        tone="neutral"
        onChange={(next) => update({ auth: next })}
      />
      {aliases.size > 0 && (
        <BadgeMenu
          label="레포"
          value={repoAlias ?? NO_REPO.value}
          options={[
            ...[...aliases].map((alias) => ({ value: alias, label: alias })),
            NO_REPO,
          ]}
          tone="outline"
          onChange={(alias) =>
            update({ repoAlias: alias === NO_REPO.value ? null : alias })
          }
        />
      )}
      <TagPicker endpoint={endpoint} />
    </div>
  );
}
