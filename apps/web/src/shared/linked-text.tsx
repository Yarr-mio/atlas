import { webTextParts } from '@/shared/web-text';

/** 글 속의 웹 주소를 새 탭으로 여는 링크로 표시 */
export function LinkedText({ text }: { text: string }) {
  return webTextParts(text).map(({ text: part, start, href }) =>
    href === null ? (
      part
    ) : (
      <a
        key={start}
        href={href}
        target="_blank"
        rel="noreferrer"
        className="pointer-events-auto break-all text-accent underline"
      >
        {part}
      </a>
    ),
  );
}
