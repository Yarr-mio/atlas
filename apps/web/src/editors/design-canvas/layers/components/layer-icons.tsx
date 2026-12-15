import type { ScreenNodeType } from '@polaris/schema';
import {
  ArrowUpRight,
  Circle,
  Diamond,
  Group,
  Hash,
  Image,
  Minus,
  Pencil,
  Square,
  Type,
} from 'lucide-react';
import type { ReactNode } from 'react';

const ICON = 'size-3.5 shrink-0 text-icon';

/** 레이어 행 왼쪽 종류 아이콘(C05) */
export const LAYER_ICON: Readonly<Record<ScreenNodeType, ReactNode>> = {
  frame: <Hash aria-hidden className={ICON} />,
  group: <Group aria-hidden className={ICON} />,
  rectangle: <Square aria-hidden className={ICON} />,
  ellipse: <Circle aria-hidden className={ICON} />,
  diamond: <Diamond aria-hidden className={ICON} />,
  line: <Minus aria-hidden className={ICON} />,
  arrow: <ArrowUpRight aria-hidden className={ICON} />,
  freehand: <Pencil aria-hidden className={ICON} />,
  text: <Type aria-hidden className={ICON} />,
  image: <Image aria-hidden className={ICON} />,
};
