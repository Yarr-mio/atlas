import { MINUTE_MS } from '@/shared/time';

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

// 리뷰(2026-12-17): 따로 두던 MINUTE_MS를 shared/time 것으로 바꿨다
const HOUR_MINUTES = 60;
const DAY_HOURS = 24;

/** 마지막 사용 → "지금" · "5분 전" · "3시간 전" · "3일 전" */
export function describeLastSeen(iso: string, now: Date): string {
  const minutes = Math.floor(
    (now.getTime() - new Date(iso).getTime()) / MINUTE_MS,
  );
  if (minutes < 1) {
    return '지금';
  }
  if (minutes < HOUR_MINUTES) {
    return `${minutes}분 전`;
  }
  const hours = Math.floor(minutes / HOUR_MINUTES);
  return hours < DAY_HOURS
    ? `${hours}시간 전`
    : `${Math.floor(hours / DAY_HOURS)}일 전`;
}
