import type { ChatMode } from '@/lib/types';

export interface ModeMeta {
  value: ChatMode;
  label: string;
  short: string;
  description: string;
}

export const MODES: ModeMeta[] = [
  { value: 'chat', label: 'Chat', short: 'Chat', description: 'Plain conversation.' },
  {
    value: 'agent',
    label: 'Agent',
    short: 'Agent',
    description: 'The model can use tools and create files.',
  },
  {
    value: 'coding',
    label: 'Coding agent',
    short: 'Coding',
    description: 'Autonomous coding agent: plans, writes and reviews code files.',
  },
];

export function modeMeta(mode: ChatMode): ModeMeta {
  return MODES.find((entry) => entry.value === mode) ?? MODES[0];
}

export function isAgentMode(mode: ChatMode): boolean {
  return mode !== 'chat';
}
