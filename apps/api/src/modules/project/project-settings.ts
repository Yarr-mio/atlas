import { z } from 'zod';

/** project.settings(jsonb)에 두는 값. 없는 칸은 기본값으로 읽는다 */
const ProjectSettings = z.object({
  agentDirectEdit: z.boolean().catch(false),
});
export type ProjectSettings = z.infer<typeof ProjectSettings>;

export function readProjectSettings(value: unknown): ProjectSettings {
  const object = typeof value === 'object' && value !== null ? value : {};
  return ProjectSettings.parse(object);
}
