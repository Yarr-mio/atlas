import { Avatar } from '@/ui';

/** 멘션한 팀원의 아바타와 이름, TC와 장애 리포트 공용 */
export function PersonTag({ name }: { name: string }) {
  return (
    <span
      data-person-tag=""
      className="inline-flex items-center gap-1 rounded-full bg-surface-muted py-0.5 pr-1.5 pl-0.5 align-middle text-body-sm whitespace-nowrap text-text"
    >
      <Avatar aria-hidden name={name} size={20} />
      {name}
    </span>
  );
}
