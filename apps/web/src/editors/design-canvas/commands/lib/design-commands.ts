import {
  chordMatches,
  type KeyChord,
} from '@/editors/design-canvas/commands/lib/command-keys';

/** 디자인 캔버스 편집 명령(CV-20~28) */
export const DesignCommand = {
  Copy: 'copy',
  Cut: 'cut',
  Paste: 'paste',
  PasteHere: 'paste-here',
  Duplicate: 'duplicate',
  Delete: 'delete',
  SelectAll: 'select-all',
  Group: 'group',
  Frame: 'frame',
  Ungroup: 'ungroup',
  Row: 'row',
  Forward: 'forward',
  Backward: 'backward',
  Front: 'front',
  Back: 'back',
  AlignLeft: 'align-left',
  AlignRight: 'align-right',
  AlignTop: 'align-top',
  AlignBottom: 'align-bottom',
  AlignCenterX: 'align-center-x',
  AlignCenterY: 'align-center-y',
  DistributeX: 'distribute-x',
  DistributeY: 'distribute-y',
  Rename: 'rename',
  Shortcuts: 'shortcuts',
  ZoomFit: 'zoom-fit',
  ZoomSelection: 'zoom-selection',
  ZoomActual: 'zoom-actual',
  ZoomIn: 'zoom-in',
  ZoomOut: 'zoom-out',
} as const;
export type DesignCommand = (typeof DesignCommand)[keyof typeof DesignCommand];

/** 단축키 표 묶음 */
export const CommandGroup = {
  Edit: '편집',
  Arrange: '묶기 · 배치',
  Align: '정렬',
  View: '보기',
} as const;
export type CommandGroup = (typeof CommandGroup)[keyof typeof CommandGroup];

export interface CommandSpec {
  readonly id: DesignCommand;
  readonly label: string;
  readonly group: CommandGroup;
  /** 첫 키가 표 · 메뉴에 나온다. 없으면 메뉴로만 */
  readonly keys: readonly KeyChord[];
  /** 다른 곳(W06-05 고르기 단축키)이 키를 받는다: 표 · 메뉴에만 적는다 */
  readonly keyOwnedElsewhere?: boolean;
}

const { Edit, Arrange, Align, View } = CommandGroup;
const mod = (code: string, more: Omit<KeyChord, 'code' | 'mod'> = {}) => ({
  code,
  mod: true,
  ...more,
});
const alt = (code: string, shift = false) => ({ code, alt: true, shift });

/** 명령 목록: 단축키 표 · 우클릭 메뉴 · 키 받기가 모두 이 목록을 쓴다(AC-PE-07 표와 동작이 같다) */
export const COMMANDS: readonly CommandSpec[] = [
  { id: DesignCommand.Copy, label: '복사', group: Edit, keys: [mod('KeyC')] },
  {
    id: DesignCommand.Cut,
    label: '잘라내기',
    group: Edit,
    keys: [mod('KeyX')],
  },
  {
    id: DesignCommand.Paste,
    label: '붙여넣기',
    group: Edit,
    keys: [mod('KeyV')],
  },
  {
    id: DesignCommand.PasteHere,
    label: '여기에 붙여넣기',
    group: Edit,
    keys: [],
  },
  {
    id: DesignCommand.Duplicate,
    label: '복제',
    group: Edit,
    keys: [mod('KeyD')],
  },
  {
    id: DesignCommand.Delete,
    label: '삭제',
    group: Edit,
    keys: [{ code: 'Backspace' }, { code: 'Delete' }],
  },
  {
    id: DesignCommand.SelectAll,
    label: '전체 선택',
    group: Edit,
    keys: [mod('KeyA')],
    keyOwnedElsewhere: true,
  },
  {
    id: DesignCommand.Rename,
    label: '이름 바꾸기',
    group: Edit,
    keys: [mod('KeyR'), { code: 'F2' }],
  },
  {
    id: DesignCommand.Group,
    label: '그룹으로 묶기',
    group: Arrange,
    keys: [mod('KeyG')],
  },
  {
    id: DesignCommand.Frame,
    label: '프레임으로 묶기',
    group: Arrange,
    keys: [mod('KeyG', { alt: true })],
  },
  {
    id: DesignCommand.Ungroup,
    label: '묶음 해제',
    group: Arrange,
    keys: [mod('KeyG', { shift: true })],
  },
  {
    id: DesignCommand.Row,
    label: '가로 자동 배치',
    group: Arrange,
    keys: [{ code: 'KeyA', shift: true }],
  },
  {
    id: DesignCommand.Forward,
    label: '앞으로',
    group: Arrange,
    keys: [mod('BracketRight')],
  },
  {
    id: DesignCommand.Backward,
    label: '뒤로',
    group: Arrange,
    keys: [mod('BracketLeft')],
  },
  {
    id: DesignCommand.Front,
    label: '맨 앞으로',
    group: Arrange,
    keys: [{ code: 'BracketRight' }],
  },
  {
    id: DesignCommand.Back,
    label: '맨 뒤로',
    group: Arrange,
    keys: [{ code: 'BracketLeft' }],
  },
  {
    id: DesignCommand.AlignLeft,
    label: '왼쪽 정렬',
    group: Align,
    keys: [alt('KeyA')],
  },
  {
    id: DesignCommand.AlignRight,
    label: '오른쪽 정렬',
    group: Align,
    keys: [alt('KeyD')],
  },
  {
    id: DesignCommand.AlignTop,
    label: '위쪽 정렬',
    group: Align,
    keys: [alt('KeyW')],
  },
  {
    id: DesignCommand.AlignBottom,
    label: '아래쪽 정렬',
    group: Align,
    keys: [alt('KeyS')],
  },
  {
    id: DesignCommand.AlignCenterX,
    label: '가로 가운데 정렬',
    group: Align,
    keys: [alt('KeyH')],
  },
  {
    id: DesignCommand.AlignCenterY,
    label: '세로 가운데 정렬',
    group: Align,
    keys: [alt('KeyV')],
  },
  {
    id: DesignCommand.DistributeX,
    label: '가로 간격 균등',
    group: Align,
    keys: [alt('KeyH', true)],
  },
  {
    id: DesignCommand.DistributeY,
    label: '세로 간격 균등',
    group: Align,
    keys: [alt('KeyV', true)],
  },
  {
    id: DesignCommand.Shortcuts,
    label: '단축키 표',
    group: View,
    keys: [{ code: 'Slash', shift: true }],
  },
  {
    id: DesignCommand.ZoomFit,
    label: '전체 보기',
    group: View,
    keys: [{ code: 'Digit1', shift: true }],
  },
  {
    id: DesignCommand.ZoomSelection,
    label: '선택 영역 보기',
    group: View,
    keys: [{ code: 'Digit2', shift: true }],
  },
  {
    id: DesignCommand.ZoomActual,
    label: '100%',
    group: View,
    keys: [{ code: 'Digit0' }, { code: 'Digit0', shift: true }],
  },
  {
    id: DesignCommand.ZoomIn,
    label: '확대',
    group: View,
    keys: [{ code: 'Equal' }, { code: 'Equal', shift: true }],
  },
  {
    id: DesignCommand.ZoomOut,
    label: '축소',
    group: View,
    keys: [{ code: 'Minus' }],
  },
];

export const COMMAND_BY_ID: ReadonlyMap<DesignCommand, CommandSpec> = new Map(
  COMMANDS.map((spec) => [spec.id, spec]),
);

/** 키 → 명령. 다른 곳이 받는 키(⌘A)는 빼고, 바꿈 키까지 같아야 한다 */
export function commandOfKey(event: KeyboardEvent): CommandSpec | undefined {
  return COMMANDS.find(
    (spec) =>
      !spec.keyOwnedElsewhere &&
      spec.keys.some((chord) => chordMatches(event, chord)),
  );
}
