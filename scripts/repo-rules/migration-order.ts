import type { Violation } from './types.ts';

export const MIGRATIONS_DIR = 'apps/api/prisma/migrations';

const MIGRATION_NAME = /^(\d{14})_(.+)$/;
const TIMESTAMP_PARTS = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/;
const TIMESTAMP_LENGTH = 14;
const MS_PER_MINUTE = 60_000;

interface Migration {
  name: string;
  timestamp: string;
  slug: string;
}

function parse(name: string): Migration | null {
  const match = MIGRATION_NAME.exec(name);
  if (match === null) {
    return null;
  }
  const [, timestamp = '', slug = ''] = match;
  return { name, timestamp, slug };
}

function toDate(timestamp: string): Date {
  return new Date(timestamp.replace(TIMESTAMP_PARTS, '$1-$2-$3T$4:$5:$6Z'));
}

/** Prisma가 마이그레이션 이름에 쓰는 UTC 시각(YYYYMMDDHHMMSS) */
export function toTimestamp(date: Date): string {
  return date.toISOString().replace(/\D/g, '').slice(0, TIMESTAMP_LENGTH);
}

function addMinutes(timestamp: string, minutes: number): string {
  return toTimestamp(
    new Date(toDate(timestamp).getTime() + minutes * MS_PER_MINUTE),
  );
}

function migrations(names: string[]): Migration[] {
  return names
    .map(parse)
    .filter((m): m is Migration => m !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function renameCommand(from: string, to: string): string {
  return `git mv ${MIGRATIONS_DIR}/${from} ${MIGRATIONS_DIR}/${to}`;
}

/**
 * 이 브랜치가 새로 더한 마이그레이션(main에 없는 이름)은 main의 가장 최근 것보다 뒤 시각이어야 한다.
 * main에 이미 있는 이름은 보지 않는다(적용된 마이그레이션은 고치지 않는다).
 * 어기면 새 마이그레이션 전부를 원래 순서대로 1분 간격의 뒤 시각으로 옮기는 git mv 명령을 알려 준다.
 */
export function checkMigrationOrder(
  mainNames: string[],
  branchNames: string[],
  now: Date,
): Violation[] {
  const main = migrations(mainNames);
  const latest = main.at(-1);
  if (latest === undefined) {
    return [];
  }
  const onMain = new Set(main.map((m) => m.name));
  const added = migrations(branchNames).filter((m) => !onMain.has(m.name));
  const early = added.filter((m) => m.timestamp <= latest.timestamp);
  if (early.length === 0) {
    return [];
  }
  const nowTimestamp = toTimestamp(now);
  const start =
    nowTimestamp > latest.timestamp
      ? nowTimestamp
      : addMinutes(latest.timestamp, 1);
  const commands = added
    .map((m, i) => ({ from: m.name, to: `${addMinutes(start, i)}_${m.slug}` }))
    .filter((r) => r.from !== r.to)
    .map((r) => renameCommand(r.from, r.to));
  return [
    {
      rule: 'migration-order',
      message: [
        `이 브랜치가 더한 마이그레이션 ${early.map((m) => m.name).join(' · ')}의 시각이 main의 가장 최근 마이그레이션 ${latest.name}보다 뒤가 아니다.`,
        `마이그레이션은 이름(시각) 순서로 적용되므로 새 마이그레이션은 ${latest.timestamp} 뒤 시각이어야 한다. main에 이미 있는 이름은 고치지 않는다.`,
        '아래 명령으로 이 브랜치의 새 마이그레이션 폴더 이름만 바꿔라(커밋 전 폴더면 git mv 대신 mv, 내용 · 순서는 그대로). 로컬 DB에 옛 이름으로 적용했다면 pnpm db:migrate가 로컬 DB 초기화를 물어본다.',
      ].join('\n  '),
      files: commands,
    },
  ];
}
