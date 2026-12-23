import { Avatar } from '@/ui';

/** 알림을 받는(받은) 사람: 아바타 · 이름 */
export function NoticePerson({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2 text-body-sm font-medium text-text">
      <Avatar name={name} aria-hidden />
      <span>{name}</span>
    </span>
  );
}
