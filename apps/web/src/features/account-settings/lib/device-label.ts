interface Pattern {
  name: string;
  test: RegExp;
}

/** 앞에 있는 것이 먼저 맞는다 (Edge · Opera는 Chrome 문자열도 담는다) */
const BROWSERS: Pattern[] = [
  { name: 'Edge', test: /Edg\// },
  { name: 'Opera', test: /OPR\// },
  { name: 'Firefox', test: /Firefox\// },
  { name: 'Chrome', test: /Chrome\// },
  { name: 'Safari', test: /Safari\// },
];

const SYSTEMS: Pattern[] = [
  { name: 'iOS', test: /iPhone|iPad/ },
  { name: 'Android', test: /Android/ },
  { name: 'Windows', test: /Windows/ },
  { name: 'macOS', test: /Mac OS X|Macintosh/ },
  { name: 'Linux', test: /Linux/ },
];

const UNKNOWN_DEVICE = '알 수 없는 기기';
const SEPARATOR = ' · ';

function match(patterns: Pattern[], ua: string): string | undefined {
  return patterns.find((p) => p.test.test(ua))?.name;
}

/** User-Agent → "Chrome · Windows" (F03) */
export function describeDevice(userAgent: string | null): string {
  if (!userAgent) {
    return UNKNOWN_DEVICE;
  }
  const parts = [match(BROWSERS, userAgent), match(SYSTEMS, userAgent)].filter(
    (part): part is string => part !== undefined,
  );
  return parts.length > 0 ? parts.join(SEPARATOR) : UNKNOWN_DEVICE;
}
