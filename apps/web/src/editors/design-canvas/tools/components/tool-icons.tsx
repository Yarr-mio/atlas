import {
  Circle,
  Diamond,
  Frame,
  Hand,
  Image,
  MapPin,
  MessageCircle,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Square,
  Type,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { DesignTool } from '@/editors/design-canvas/tools/lib/design-tools';

export const TOOL_ICON: Readonly<Record<DesignTool, ReactNode>> = {
  select: <MousePointer2 />,
  hand: <Hand />,
  frame: <Frame />,
  rectangle: <Square />,
  ellipse: <Circle />,
  diamond: <Diamond />,
  line: <Minus />,
  arrow: <MoveUpRight />,
  freehand: <Pencil />,
  text: <Type />,
  pin: <MapPin />,
  image: <Image />,
  comment: <MessageCircle />,
};
