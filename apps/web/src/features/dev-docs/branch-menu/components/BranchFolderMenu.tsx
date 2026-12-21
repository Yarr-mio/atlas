import { DevBranchStatus, type DevDocTreeBranch } from '@polaris/schema';
import { Archive, ArchiveRestore, MoreHorizontal, Users } from 'lucide-react';
import { useState } from 'react';
import { AssigneeEditor } from '@/features/dev-docs/assignees';
import { useBranchMenu } from '@/features/dev-docs/branch-menu/hooks/use-branch-menu';
import { Button, Dialog, IconButton, Menu, MenuItem } from '@/ui';

export interface BranchFolderMenuProps {
  ws: string;
  projectKey: string;
  branch: DevDocTreeBranch;
}

function BranchAssigneesDialog({
  ws,
  branch,
  open,
  onClose,
  onAdd,
  onRemove,
}: {
  ws: string;
  branch: DevDocTreeBranch;
  open: boolean;
  onClose: () => void;
  onAdd: (userId: string) => void;
  onRemove: (userId: string) => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="폴더 담당"
      description={`${branch.name} · 담당은 표시용이며 권한이 아닙니다.`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      }
    >
      <AssigneeEditor
        ws={ws}
        people={branch.assignees}
        onAdd={onAdd}
        onRemove={onRemove}
      />
    </Dialog>
  );
}

/** D08 폴더 메뉴: 담당 편집 · 보관 / 되살리기. 보관해도 안의 문서는 편집된다(D-7) */
export function BranchFolderMenu({
  ws,
  projectKey,
  branch,
}: BranchFolderMenuProps) {
  const [editing, setEditing] = useState(false);
  const { setStatus, addAssignee, removeAssignee } = useBranchMenu({
    ws,
    projectKey,
    branchId: branch.id,
  });
  const archived = branch.status === DevBranchStatus.enum.archived;
  return (
    <>
      <Menu
        label={`${branch.name} 폴더 메뉴`}
        trigger={(props) => (
          <IconButton
            {...props}
            label={`${branch.name} 폴더 메뉴`}
            icon={<MoreHorizontal aria-hidden />}
            variant="ghost"
            size="sm"
          />
        )}
      >
        <MenuItem
          icon={<Users aria-hidden />}
          onSelect={() => setEditing(true)}
        >
          담당 편집
        </MenuItem>
        <MenuItem
          icon={
            archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />
          }
          onSelect={() =>
            setStatus.mutate(
              archived
                ? DevBranchStatus.enum.active
                : DevBranchStatus.enum.archived,
            )
          }
        >
          {archived ? '되살리기' : '보관'}
        </MenuItem>
      </Menu>
      <BranchAssigneesDialog
        ws={ws}
        branch={branch}
        open={editing}
        onClose={() => setEditing(false)}
        onAdd={(userId) => addAssignee.mutate(userId)}
        onRemove={(userId) => removeAssignee.mutate(userId)}
      />
    </>
  );
}
