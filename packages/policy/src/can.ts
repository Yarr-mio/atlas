import { type Action, ROLE_ACTIONS, type Role } from './actions.ts';

/** 요청한 사용자의 한 워크스페이스 멤버십 */
export interface Actor {
  workspaceId: string;
  role: Role;
}

export interface Resource {
  workspaceId: string;
}

/** 같은 워크스페이스의 구성원이고 팀 역할이 액션을 허용하면 true (B-3) */
export function can(actor: Actor, action: Action, resource: Resource): boolean {
  return (
    actor.workspaceId === resource.workspaceId &&
    ROLE_ACTIONS[actor.role].has(action)
  );
}
