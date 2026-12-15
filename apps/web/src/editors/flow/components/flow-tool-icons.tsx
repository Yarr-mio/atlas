import {
  ArrowRightLeft,
  Circle,
  CirclePlay,
  CircleStop,
  Cpu,
  Database,
  Diamond,
  FileText,
  Hand,
  Keyboard,
  Monitor,
  MousePointer2,
  Spline,
  Square,
  StickyNote,
  Type,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { FlowTool } from '@/editors/flow/lib/flow-tools';

export const TOOL_ICON: Readonly<Record<FlowTool, ReactNode>> = {
  select: <MousePointer2 />,
  hand: <Hand />,
  screen: <Monitor />,
  action: <Square />,
  decision: <Diamond />,
  start: <CirclePlay />,
  end: <CircleStop />,
  process: <Cpu />,
  ellipse: <Circle />,
  io: <ArrowRightLeft />,
  document: <FileText />,
  database: <Database />,
  manual_input: <Keyboard />,
  text: <Type />,
  connector: <Spline />,
  memo: <StickyNote />,
};
