import {
  chordText,
  type KeyChord,
} from '@/editors/design-canvas/commands/lib/command-keys';
import {
  DesignTool,
  DISABLED_TOOLS,
  TOOL_LABEL,
  TOOL_SHORTCUT,
} from '@/editors/design-canvas/tools';
import {
  COMMANDS,
  CommandGroup,
} from '@/editors/design-canvas/commands/lib/design-commands';

/** 단축키 표 한 줄 */
export interface ShortcutRow {
  readonly label: string;
  readonly keys: string;
}

export interface ShortcutSection {
  readonly title: string;
  readonly rows: readonly ShortcutRow[];
}

const KEY_JOIN = ' · ';
const HOLD_SPACE = 'Space(누르는 동안)';
const ARROW_SHIFT_KEY = 'L';
/** 커서챗(CM-10). 도구를 바꾸지 않고 공통 캔버스가 받는다 */
const CURSOR_CHAT_ROW: ShortcutRow = { label: '한마디 남기기', keys: '/' };

const shiftText = (mac: boolean) => (mac ? '⇧' : 'Shift+');

const keysText = (keys: readonly KeyChord[], mac: boolean) =>
  keys.map((chord) => chordText(chord, mac)).join(KEY_JOIN);

/** 편집 명령 묶음별 표(명령 목록에서 바로 만든다: 표와 실제 키가 같다) */
export function commandSections(mac: boolean): ShortcutSection[] {
  return Object.values(CommandGroup).map((title) => ({
    title,
    rows: COMMANDS.filter(
      (spec) => spec.group === title && spec.keys.length > 0,
    ).map((spec) => ({ label: spec.label, keys: keysText(spec.keys, mac) })),
  }));
}

/** 고르기(W06-05) 단축키 */
export function selectionSection(mac: boolean): ShortcutSection {
  const shift = shiftText(mac);
  return {
    title: '고르기 · 옮기기',
    rows: [
      { label: '1px 옮기기', keys: '← ↑ → ↓' },
      { label: '10px 옮기기', keys: `${shift}← ↑ → ↓` },
      { label: '안쪽 선택', keys: 'Enter' },
      { label: '부모 선택', keys: `${shift}Enter` },
      { label: '선택 해제', keys: 'Esc' },
      { label: '텍스트 고치기', keys: 'Enter' },
    ],
  };
}

/** 마우스 조작(CV+5) */
export function mouseSection(mac: boolean): ShortcutSection {
  const [mod, alt, shift] = mac ? ['⌘', '⌥', '⇧'] : ['Ctrl', 'Alt', 'Shift'];
  return {
    title: '마우스',
    rows: [
      { label: '고르기 · 더하기 · 빼기', keys: `누르기 · ${shift}+누르기` },
      { label: '그룹 안 레이어 바로 집기', keys: `${mod}+누르기` },
      { label: '범위 선택', keys: '빈 곳 끌기' },
      { label: '옮기기 · 축 고정', keys: `끌기 · ${shift}+끌기` },
      { label: '복제하며 옮기기', keys: `${alt}+끌기` },
      {
        label: '크기 · 비율 유지 · 가운데 고정',
        keys: `모서리 끌기 · ${shift} · ${alt}`,
      },
      { label: '화면 이동', keys: '휠 · Space+끌기 · 가운데 버튼 끌기' },
      { label: '확대 · 축소', keys: `${mod}+휠` },
      { label: '편집 메뉴', keys: '오른쪽 버튼' },
    ],
  };
}

/** 도구 글자 키에 더해 받는 키: 화살표 Shift+L, 손 Space(누르는 동안) */
function toolKeys(tool: DesignTool, key: string, mac: boolean): string {
  if (tool === DesignTool.Arrow) {
    return `${shiftText(mac)}${ARROW_SHIFT_KEY}${KEY_JOIN}${key}`;
  }
  return tool === DesignTool.Hand ? `${key}${KEY_JOIN}${HOLD_SPACE}` : key;
}

/** 도구(CV-1) 단축키와 커서챗. 자리만 둔 도구는 뺀다 */
export function toolSection(mac: boolean): ShortcutSection {
  return {
    title: '도구',
    rows: [
      ...Object.values(DesignTool).flatMap((tool) => {
        const key = TOOL_SHORTCUT[tool];
        return key && !DISABLED_TOOLS.has(tool)
          ? [{ label: TOOL_LABEL[tool], keys: toolKeys(tool, key, mac) }]
          : [];
      }),
      CURSOR_CHAT_ROW,
    ],
  };
}
