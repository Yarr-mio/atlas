import type { EnvVarView } from '@polaris/doc-model';
import { useEnvironmentContext } from '@/editors/environment/hooks/environment-context';
import {
  ENV_EXAMPLE_FILE,
  envExample,
  repoAliasesOf,
} from '@/editors/environment/lib/env-example';
import { downloadFile } from '@/shared/export';
import { Button, Menu, MenuItem } from '@/ui';

const LABEL = '.env.example 내보내기';
const ALL = '모든 변수';
const FILE_TYPE = 'text/plain;charset=utf-8';

function download(envVars: readonly EnvVarView[]) {
  const blob = new Blob([envExample(envVars)], { type: FILE_TYPE });
  downloadFile(blob, ENV_EXAMPLE_FILE);
}

/** `.env.example` 내려받기. 레포를 고르면 그 레포 변수만 담는다 */
export function EnvExampleExport() {
  const { envVars } = useEnvironmentContext().view;
  return (
    <Menu
      label={LABEL}
      trigger={(props) => (
        <Button
          size="sm"
          variant="secondary"
          disabled={envVars.length === 0}
          {...props}
        >
          {LABEL}
        </Button>
      )}
    >
      <MenuItem onSelect={() => download(envVars)}>{ALL}</MenuItem>
      {repoAliasesOf(envVars).map((alias) => (
        <MenuItem
          key={alias}
          onSelect={() =>
            download(envVars.filter(({ repoAlias }) => repoAlias === alias))
          }
        >
          {alias}
        </MenuItem>
      ))}
    </Menu>
  );
}
