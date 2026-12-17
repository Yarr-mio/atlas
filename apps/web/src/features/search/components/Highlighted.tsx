import { highlightParts } from '@/features/search/lib/highlight';

/** 검색어와 일치한 글자만 굵게(Command/Item 인스턴스의 Bold) */
export function Highlighted({ text, query }: { text: string; query: string }) {
  return highlightParts(text, query).map((part, index) =>
    part.match ? (
      <strong key={index} className="font-bold">
        {part.text}
      </strong>
    ) : (
      part.text
    ),
  );
}
